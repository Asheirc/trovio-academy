import { NextRequest, NextResponse } from "next/server";
import { RoomServiceClient } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (!userId) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const classId = typeof body.classId === "string" ? body.classId : "";
    const action = typeof body.action === "string" ? body.action : "";
    if (!/^[0-9a-f-]{36}$/i.test(classId) || !["mute_track", "mute_all_audio"].includes(action)) {
      return NextResponse.json({ error: "Invalid classroom moderation request." }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const [{ data: profile }, { data: liveClass }] = await Promise.all([
      admin.from("profiles").select("role,staff_approval_status,staff_roles").eq("id", userId).maybeSingle(),
      admin.from("live_classes").select("id,course_id,room_name,created_by,status").eq("id", classId).maybeSingle(),
    ]);
    if (!profile || !liveClass || liveClass.status === "ended" || liveClass.status === "cancelled") {
      return NextResponse.json({ error: "This classroom is unavailable." }, { status: 404 });
    }
    const { data: course } = await admin.from("courses").select("instructor_id").eq("id", liveClass.course_id).maybeSingle();
    const isLiveManager = profile.role === "staff" && profile.staff_approval_status === "approved" && profile.staff_roles?.includes("live_class_manager");
    const isApprovedStaff = profile.role === "staff" && profile.staff_approval_status === "approved";
    const isTeacher = profile.role === "admin" || (isApprovedStaff && (isLiveManager || liveClass.created_by === userId || course?.instructor_id === userId));
    if (!isTeacher) return NextResponse.json({ error: "Only the tutor can control other participants." }, { status: 403 });

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const serverUrl = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !serverUrl) return NextResponse.json({ error: "Live classroom is not configured." }, { status: 503 });

    const service = new RoomServiceClient(serverUrl, apiKey, apiSecret);
    const participants = await service.listParticipants(liveClass.room_name);

    if (action === "mute_track") {
      const identity = typeof body.identity === "string" ? body.identity : "";
      const trackSid = typeof body.trackSid === "string" ? body.trackSid : "";
      const participant = participants.find((item) => item.identity === identity && identity !== userId);
      const track = participant?.tracks?.find((item) => item.sid === trackSid);
      if (!participant || !track) return NextResponse.json({ error: "Participant or track not found." }, { status: 404 });
      await service.mutePublishedTrack(liveClass.room_name, identity, trackSid, true);
      return NextResponse.json({ success: true });
    }

    const audioTracks = participants
      .filter((participant) => participant.identity !== userId)
      .flatMap((participant) => participant.tracks
        .filter((track) => Number(track.source) === 2 || String(track.source).toLowerCase().includes("microphone"))
        .map((track) => ({ identity: participant.identity, sid: track.sid })));
    await Promise.all(audioTracks.map(({ identity, sid }) =>
      service.mutePublishedTrack(liveClass.room_name, identity, sid, true)
    ));
    return NextResponse.json({ success: true, mutedCount: audioTracks.length });
  } catch (error) {
    console.error("LiveKit moderation error:", error);
    return NextResponse.json({ error: "Could not apply classroom controls. Please try again." }, { status: 500 });
  }
}
