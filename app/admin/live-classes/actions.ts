"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");
  return { supabase, userId };
}

export async function createLiveClass(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const courseId = String(formData.get("course_id") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const localDateTime = String(formData.get("scheduled_at") || "");
  const timeZone = String(formData.get("time_zone") || "Asia/Dubai");
  const duration = Number(formData.get("duration_minutes") || 60);
  const allowedTimeZones = ["Asia/Dubai", "Asia/Kolkata", "Asia/Riyadh", "UTC"];
  if (!allowedTimeZones.includes(timeZone)) redirect("/admin/live-classes?error=date");
  if (!courseId || !title || !localDateTime || !Number.isInteger(duration) || duration < 5 || duration > 360) redirect("/admin/live-classes?error=required");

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
  const { supabase } = await requireAdmin();
  const id = String(formData.get("class_id") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["live", "ended", "cancelled"].includes(status)) redirect("/admin/live-classes?error=status");
  const update = status === "live" ? { status, started_at: new Date().toISOString(), ended_at: null }
    : status === "ended" ? { status, ended_at: new Date().toISOString() } : { status };
  const { error } = await supabase.from("live_classes").update(update).eq("id", id);
  if (error) redirect("/admin/live-classes?error=save");
  revalidatePath("/admin/live-classes");
  revalidatePath("/dashboard/live-classes");
  redirect("/admin/live-classes?updated=1");
}
