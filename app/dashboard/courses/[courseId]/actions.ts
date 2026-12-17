"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function saveLessonProgress(
  courseId: string,
  lessonId: string,
  positionSeconds: number,
  completed: boolean
): Promise<{ ok: boolean; message?: string }> {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) return { ok: false, message: "Please sign in again." };

  const [{ data: enrollment }, { data: lesson }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("status")
      .eq("student_id", userId)
      .eq("course_id", courseId)
      .in("status", ["active", "completed"])
      .maybeSingle(),
    supabase
      .from("lessons")
      .select("id, course_id")
      .eq("id", lessonId)
      .eq("course_id", courseId)
      .maybeSingle(),
  ]);

  if (!enrollment || !lesson) return { ok: false, message: "You do not have access to this lesson." };

  const safePosition = Number.isFinite(positionSeconds)
    ? Math.max(0, Math.min(86400, Math.floor(positionSeconds)))
    : 0;

  const { data: previous } = await supabase
    .from("lesson_progress")
    .select("watched_seconds, is_completed")
    .eq("student_id", userId)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  const { error } = await supabase.from("lesson_progress").upsert(
    {
      student_id: userId,
      lesson_id: lessonId,
      watched_seconds: Math.max(previous?.watched_seconds ?? 0, safePosition),
      last_position_seconds: safePosition,
      is_completed: completed || previous?.is_completed === true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,lesson_id" }
  );

  if (error) {
    console.error("Could not save lesson progress:", error.message);
    return { ok: false, message: "Progress could not be saved. Please try again." };
  }

  revalidatePath(`/dashboard/courses/${courseId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}
