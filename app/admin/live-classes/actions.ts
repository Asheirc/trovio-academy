"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { EgressClient, EncodedFileOutput, RoomServiceClient, S3Upload } from "livekit-server-sdk";
import { requireModuleAccess } from "@/lib/auth/staff-access";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

function localTimeToUtc(value: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Invalid date");
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  let guess = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  for (let i = 0; i < 3; i++) {
    const values = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, part.value]));
    const represented = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
    guess += Date.UTC(year, month - 1, day, hour, minute) - represented;
  }
  return new Date(guess).toISOString();
}

async function requireAdmin() {
  const access = await requireModuleAccess("live_classes");
  return { ...access, supabase: createAdminSupabaseClient() };
}

function recordingConfig() {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const endpoint = process.env.R2_ENDPOINT;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secretKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  if (!url || !apiKey || !apiSecret || !endpoint || !accessKey || !secretKey || !bucket) return null;
  return { egress: new EgressClient(url, apiKey, apiSecret), rooms: new RoomServiceClient(url, apiKey, apiSecret), endpoint, accessKey, secretKey, bucket };
}

export async function createLiveClass(formData: FormData) {
  const { supabase, userId, isAdmin, profile } = await requireAdmin();
  const courseId = String(formData.get("course_id") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const localDateTime = String(formData.get("scheduled_at") || "");
  const timeZone = String(formData.get("time_zone") || "Asia/Dubai");
  const duration = Number(formData.get("duration_minutes") || 60);
  const allowedTimeZones = ["Asia/Dubai", "Asia/Kolkata", "Asia/Riyadh", "UTC"];
  if (!allowedTimeZones.includes(timeZone)) redirect("/admin/live-classes?error=date");
  if (!courseId || !title || !localDateTime || !Number.isInteger(duration) || duration < 5 || duration > 360) redirect("/admin/live-classes?error=required");
  const canManageAll = isAdmin || profile.staff_roles?.includes("live_class_manager");
  if (!canManageAll) {
    const { data: assignedCourse } = await supabase.from("courses").select("id").eq("id", courseId).eq("instructor_id", userId).maybeSingle();
    if (!assignedCourse) redirect("/staff?error=course-access");
  }

  let scheduledAt: string;
  try { scheduledAt = localTimeToUtc(localDateTime, timeZone); }
  catch { redirect("/admin/live-classes?error=date"); }

  const { error } = await supabase.from("live_classes").insert({
    course_id: courseId, title, description: description || null, scheduled_at: scheduledAt,
    duration_minutes: duration, time_zone: timeZone, created_by: userId, status: "scheduled",
  });
  if (error) {
    console.error("Create live class failed:", error);
    redirect("/admin/live-classes?error=save");
  }
  revalidatePath("/admin/live-classes");
  revalidatePath("/dashboard/live-classes");
  redirect("/admin/live-classes?created=1");
}

export async function updateLiveClassStatus(formData: FormData) {
  const { supabase, userId, isAdmin, profile } = await requireAdmin();
  const canManageAll = isAdmin || profile.staff_roles?.includes("live_class_manager");
  const id = String(formData.get("class_id") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["live", "ended", "cancelled"].includes(status)) redirect("/admin/live-classes?error=status");

  const { data: liveClass } = await supabase.from("live_classes")
    .select("id,course_id,room_name,recording_egress_id,recording_status,created_by").eq("id", id).maybeSingle();
  if (!liveClass) redirect("/admin/live-classes?error=save");
  if (!canManageAll) {
    const { data: assignedCourse } = await supabase.from("courses").select("id").eq("id", liveClass.course_id).eq("instructor_id", userId).maybeSingle();
    if (!assignedCourse) redirect("/staff");
  }

  if (status === "live") {
    if (liveClass.recording_egress_id) redirect("/admin/live-classes?error=recording_exists");
    const config = recordingConfig();
    if (!config) redirect("/admin/live-classes?error=recording_config");
    const recordingPath = `r2/${id}/class-recording.mp4`;
    try {
      const output = new EncodedFileOutput({
        filepath: recordingPath,
        output: {
          case: "s3",
          value: new S3Upload({
            accessKey: config.accessKey,
            secret: config.secretKey,
            bucket: config.bucket,
            region: "auto",
            endpoint: config.endpoint,
            forcePathStyle: true,
          }),
        },
      });
      // Ensure the LiveKit room exists before starting room-composite egress.
      // The Start button may be clicked before the instructor opens the classroom.
      const existingRooms = await config.rooms.listRooms([liveClass.room_name]);
      if (!existingRooms.some((room) => room.name === liveClass.room_name)) {
        await config.rooms.createRoom({ name: liveClass.room_name, emptyTimeout: 600, maxParticipants: 100 });
      }
      const egressInfo = await config.egress.startRoomCompositeEgress(liveClass.room_name, output, { layout: "grid" });
      const { error } = await supabase.from("live_classes").update({
        status: "live", started_at: new Date().toISOString(), ended_at: null,
        recording_egress_id: egressInfo.egressId, recording_path: recordingPath,
        recording_status: "recording", recording_error: null, recording_started_at: new Date().toISOString(),
      }).eq("id", id);
      if (error) {
        await config.egress.stopEgress(egressInfo.egressId).catch(() => undefined);
        throw error;
      }
    } catch (error) {
      console.error("Live class recording start failed:", error);
      redirect("/admin/live-classes?error=recording_start");
    }
  } else {
    if (status === "ended" && liveClass.recording_egress_id && liveClass.recording_status !== "ready") {
      const config = recordingConfig();
      if (!config) redirect("/admin/live-classes?error=recording_config");
      try {
        await config.egress.stopEgress(liveClass.recording_egress_id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // LiveKit returns failed_precondition when the egress has already completed.
        // That is an idempotent success for ending the class; the webhook owns final
        // recording verification and will keep/update recording_status to ready.
        if (!/EGRESS_COMPLETE|already.*complete/i.test(message)) {
          console.error("Recording stop request failed:", error);
          redirect("/admin/live-classes?error=recording_stop");
        }
      }
    }
    const recordingStatus = liveClass.recording_status === "ready"
      ? "ready"
      : liveClass.recording_egress_id
        ? "processing"
        : liveClass.recording_status;
    const update = status === "ended"
      ? { status, ended_at: new Date().toISOString(), recording_status: recordingStatus }
      : { status, recording_status: recordingStatus };
    const { error } = await supabase.from("live_classes").update(update).eq("id", id);
    if (error) redirect("/admin/live-classes?error=save");
  }

  revalidatePath("/admin/live-classes");
  revalidatePath("/dashboard/live-classes");
  revalidatePath("/dashboard/recorded-classes");
  redirect("/admin/live-classes?updated=1");
}


export async function createIntroClass(formData: FormData) {
  const { supabase, userId, isAdmin, profile } = await requireAdmin();
  const courseId = String(formData.get("course_id") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const localDateTime = String(formData.get("scheduled_at") || "");
  const timeZone = String(formData.get("time_zone") || "Asia/Dubai");
  const duration = Number(formData.get("duration_minutes") || 45);
  const allowedTimeZones = ["Asia/Dubai", "Asia/Kolkata", "Asia/Riyadh", "UTC"];
  if (!allowedTimeZones.includes(timeZone)) redirect("/admin/live-classes?error=date");
  if (!courseId || !title || !localDateTime || !Number.isInteger(duration) || duration < 5 || duration > 180) redirect("/admin/live-classes?error=required");
  const canManageAll = isAdmin || profile.staff_roles?.includes("live_class_manager");
  if (!canManageAll) {
    const { data: assignedCourse } = await supabase.from("courses").select("id").eq("id", courseId).eq("instructor_id", userId).maybeSingle();
    if (!assignedCourse) redirect("/staff?error=course-access");
  }
  let scheduledAt: string;
  try { scheduledAt = localTimeToUtc(localDateTime, timeZone); }
  catch { redirect("/admin/live-classes?error=date"); }
  const { error } = await supabase.from("live_classes").insert({
    course_id: courseId, title, description: description || "Free public introduction session",
    scheduled_at: scheduledAt, duration_minutes: duration, time_zone: timeZone,
    created_by: userId, status: "scheduled", public_intro: true,
  });
  if (error) {
    console.error("Create public introduction class failed:", error);
    redirect("/admin/live-classes?error=save");
  }
  revalidatePath("/admin/live-classes");
  redirect("/admin/live-classes?intro_created=1");
}
