import { NextRequest, NextResponse } from "next/server";
import { RoomServiceClient } from "livekit-server-sdk";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

async function getContext(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const classId = request.nextUrl.searchParams.get("classId") || "";
  if (!/^[0-9a-f-]{36}$/i.test(classId)) return { error: NextResponse.json({ error: "Invalid live class." }, { status: 400 }) };
  const admin = createAdminSupabaseClient();
  const [{ data: profile }, { data: liveClass }] = await Promise.all([
    admin.from("profiles").select("role,staff_approval_status,staff_roles").eq("id", userId).maybeSingle(),
    admin.from("live_classes").select("id,course_id,room_name,created_by,status").eq("id", classId).maybeSingle(),
  ]);
  if (!profile || !liveClass || liveClass.status !== "live") return { error: NextResponse.json({ error: "This live class is unavailable." }, { status: 404 }) };
  const { data: course } = await admin.from("courses").select("instructor_id").eq("id", liveClass.course_id).maybeSingle();
  const approvedStaff = profile.role === "staff" && profile.staff_approval_status === "approved";
  const isTeacher = profile.role === "admin" || (approvedStaff && (profile.staff_roles?.includes("live_class_manager") || liveClass.created_by === userId || course?.instructor_id === userId));
  if (!isTeacher) {
    const { data: enrollment } = await admin.from("enrollments").select("id").eq("course_id", liveClass.course_id).eq("student_id", userId).eq("status", "active").maybeSingle();
    if (!enrollment) return { error: NextResponse.json({ error: "Active course enrollment is required." }, { status: 403 }) };
  }
  const url = process.env.LIVEKIT_URL;
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  if (!url || !key || !secret) return { error: NextResponse.json({ error: "Live classroom is not configured." }, { status: 503 }) };
  return { userId, admin, liveClass, isTeacher, service: new RoomServiceClient(url, key, secret) };
}

export async function GET(request: NextRequest) {
  try {
    const context = await getContext(request);
    if ("error" in context) return context.error;
    const { userId, admin, liveClass, isTeacher } = context;
    const [{ data: membership }, { data: groups }] = await Promise.all([
      admin.from("live_class_breakout_members").select("group_id,live_class_breakout_groups(id,group_number,room_name)").eq("live_class_id", liveClass.id).eq("participant_identity", userId).maybeSingle(),
      isTeacher ? admin.from("live_class_breakout_groups").select("id,group_number,room_name,live_class_breakout_members(participant_identity,participant_name)").eq("live_class_id", liveClass.id).order("group_number") : Promise.resolve({ data: null }),
    ]);
    return NextResponse.json({ membership: membership || null, groups: groups || [] });
  } catch (error) {
    console.error("Breakout status error:", error);
    return NextResponse.json({ error: "Could not load breakout rooms." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getContext(request);
    if ("error" in context) return context.error;
    const { userId, admin, liveClass, isTeacher, service } = context;
    const body = await request.json().catch(() => ({}));
    const action = typeof body.action === "string" ? body.action : "";

    if (action === "create_groups") {
      if (!isTeacher) return NextResponse.json({ error: "Only the tutor can create groups." }, { status: 403 });
      const groupSize = Math.min(8, Math.max(2, Number(body.groupSize) || 4));
      const participants = await service.listParticipants(liveClass.room_name);
      const students = participants.filter((participant) => participant.identity !== userId);
      if (!students.length) return NextResponse.json({ error: "Students must join the main class before groups can be created." }, { status: 400 });
      const { data: oldGroups } = await admin.from("live_class_breakout_groups").select("id,room_name").eq("live_class_id", liveClass.id);
      for (const group of oldGroups || []) await service.deleteRoom(group.room_name).catch(() => undefined);
      await admin.from("live_class_breakout_groups").delete().eq("live_class_id", liveClass.id);
      const groupCount = Math.ceil(students.length / groupSize);
      const created = [];
      for (let index = 0; index < groupCount; index++) {
        const roomName = `trovio-${liveClass.id}-breakout-${randomUUID()}`;
        const { data: group, error } = await admin.from("live_class_breakout_groups").insert({
          live_class_id: liveClass.id, group_number: index + 1, room_name: roomName, created_by: userId,
        }).select("id,group_number,room_name").single();
        if (error || !group) throw error || new Error("Could not save breakout group.");
        await service.createRoom({ name: roomName, emptyTimeout: 300, maxParticipants: groupSize + 2 });
        const members = students.slice(index * groupSize, (index + 1) * groupSize).map((participant) => ({
          live_class_id: liveClass.id, group_id: group.id, participant_identity: participant.identity,
          participant_name: participant.name || participant.identity,
        }));
        const { error: memberError } = await admin.from("live_class_breakout_members").insert(members);
        if (memberError) throw memberError;
        created.push({ ...group, members });
      }
      return NextResponse.json({ success: true, groups: created });
    }

    if (action === "join_group") {
      if (!isTeacher) return NextResponse.json({ error: "Only the tutor can join a group as a moderator." }, { status: 403 });
      const groupId = typeof body.groupId === "string" ? body.groupId : "";
      const { data: group } = await admin.from("live_class_breakout_groups").select("id").eq("id", groupId).eq("live_class_id", liveClass.id).maybeSingle();
      if (!group) return NextResponse.json({ error: "Breakout group not found." }, { status: 404 });
      await admin.from("live_class_breakout_members").upsert({
        live_class_id: liveClass.id, group_id: group.id, participant_identity: userId, participant_name: "Tutor",
      }, { onConflict: "live_class_id,participant_identity" });
      return NextResponse.json({ success: true });
    }

    if (action === "return_main") {
      await admin.from("live_class_breakout_members").delete().eq("live_class_id", liveClass.id).eq("participant_identity", userId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported breakout action." }, { status: 400 });
  } catch (error) {
    console.error("Breakout room action error:", error);
    return NextResponse.json({ error: "Could not manage breakout rooms. Please try again." }, { status: 500 });
  }
}
