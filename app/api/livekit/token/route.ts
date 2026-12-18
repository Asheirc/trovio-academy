import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub || null;
    const body = await request.json().catch(() => ({}));
    const classId = typeof body.classId === "string" ? body.classId : "";
    if (!/^[0-9a-f-]{36}$/i.test(classId)) return NextResponse.json({ error: "Invalid live class." }, { status: 400 });

    const admin = createAdminSupabaseClient();
    const { data: liveClass } = await admin.from("live_classes")
      .select("id,course_id,room_name,status,created_by,public_intro").eq("id", classId).maybeSingle();
    if (!liveClass) return NextResponse.json({ error: "This live class was not found." }, { status: 404 });
    let profile: { full_name: string | null; role: string; staff_approval_status: string | null; staff_roles: string[] | null } | null = null;
    if (userId) {
      const { data } = await admin.from("profiles").select("full_name,role,staff_approval_status,staff_roles").eq("id", userId).maybeSingle();
      profile = data;
    }
    const guestName = typeof body.guestName === "string" ? body.guestName.trim().slice(0, 80) : "";
    const guestIdentity = typeof body.guestIdentity === "string" ? body.guestIdentity : "";
    const isGuest = !userId && liveClass.public_intro === true && /^[0-9a-f-]{36}$/i.test(guestIdentity) && guestName.length >= 2;
    if (!userId && !isGuest) return NextResponse.json({ error: "Enter your name to join this free introduction class." }, { status: 401 });
    if (userId && !profile) return NextResponse.json({ error: "Your account profile could not be found." }, { status: 403 });
    if (liveClass.status !== "live") {
      return NextResponse.json({ error: "This introduction class is not live yet or has ended." }, { status: 410 });
    }

    const { data: course } = await admin.from("courses").select("instructor_id").eq("id", liveClass.course_id).maybeSingle();
    const isAdmin = profile?.role === "admin";
    const isLiveManager = profile?.role === "staff" && profile.staff_approval_status === "approved" && profile.staff_roles?.includes("live_class_manager");
    const isApprovedStaff = profile?.role === "staff" && profile.staff_approval_status === "approved";
    const isTeacher = !!userId && (isAdmin || (isApprovedStaff && (isLiveManager || liveClass.created_by === userId || course?.instructor_id === userId)));

    if (!isTeacher && !isGuest) {
      const { data: enrollment } = await admin.from("enrollments").select("id")
        .eq("course_id", liveClass.course_id).eq("student_id", userId).eq("status", "active").maybeSingle();
      if (!enrollment) return NextResponse.json({ error: "An active course enrollment is required to join." }, { status: 403 });
    }

    if (isGuest) {\n      const { error: guestError } = await admin.from("live_class_intro_guests").upsert({ live_class_id: liveClass.id, guest_identity: guestIdentity, guest_name: guestName, last_joined_at: new Date().toISOString() }, { onConflict: "live_class_id,guest_identity", ignoreDuplicates: false });\n      if (guestError) return NextResponse.json({ error: "Could not register your attendance. Please try again." }, { status: 500 });\n    }\n\n    let roomName = liveClass.room_name;
    const requestedBreakoutRoom = typeof body.breakoutRoomName === "string" ? body.breakoutRoomName : "";
    if (requestedBreakoutRoom) {
      const { data: group } = await admin.from("live_class_breakout_groups")
        .select("id,room_name").eq("live_class_id", liveClass.id).eq("room_name", requestedBreakoutRoom).maybeSingle();
      if (!group) return NextResponse.json({ error: "Breakout room not found." }, { status: 404 });
      const { data: membership } = await admin.from("live_class_breakout_members")
        .select("id").eq("live_class_id", liveClass.id).eq("group_id", group.id).eq("participant_identity", userId).maybeSingle();
      if (!membership) return NextResponse.json({ error: "You are not assigned to this breakout group." }, { status: 403 });
      roomName = group.room_name;
    }

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const serverUrl = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !serverUrl) {
      return NextResponse.json({ error: "Live classroom is not configured yet. Please contact the academy administrator." }, { status: 503 });
    }

    const accessToken = new AccessToken(apiKey, apiSecret, {
      identity: isGuest ? guestIdentity : userId!, name: isGuest ? guestName : (profile?.full_name || (isTeacher ? "Instructor" : "Student")), ttl: "2h",
    });
    accessToken.addGrant({
      roomJoin: true, room: roomName, canPublish: true, canSubscribe: true, canPublishData: true,
      ...(isTeacher ? { roomAdmin: true } : {}),
    });
    const participantToken = await accessToken.toJwt();
    return NextResponse.json({ serverUrl, participantToken, isTeacher, roomName }, { status: 201 });
  } catch (error) {
    console.error("LiveKit token error:", error);
    return NextResponse.json({ error: "Unable to prepare the live classroom. Please try again." }, { status: 500 });
  }
}
