"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function issueCertificate(formData: FormData) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const enrollmentId = String(formData.get("enrollment_id") || "");
  if (!enrollmentId) redirect("/admin/certificates?error=missing");

  const admin = createAdminSupabaseClient();
  const { data: enrollment } = await admin.from("enrollments")
    .select("id,student_id,course_id,status")
    .eq("id", enrollmentId)
    .in("status", ["active", "completed"])
    .maybeSingle();
  if (!enrollment) redirect("/admin/certificates?error=enrollment");

  const { data: existing } = await admin.from("certificates")
    .select("id")
    .eq("enrollment_id", enrollment.id)
    .maybeSingle();
  if (existing) redirect("/admin/certificates?issued=existing");

  const [{ data: lessons }, { data: quizzes }] = await Promise.all([
    admin.from("lessons").select("id").eq("course_id", enrollment.course_id),
    admin.from("assessments").select("id,total_marks").eq("course_id", enrollment.course_id).eq("status", "published").eq("kind", "quiz"),
  ]);

  if (!lessons?.length) redirect("/admin/certificates?error=no-lessons");
  const { data: progress } = await admin.from("lesson_progress")
    .select("lesson_id,is_completed")
    .eq("student_id", enrollment.student_id)
    .in("lesson_id", lessons.map((lesson) => lesson.id));
  const completed = new Set((progress ?? []).filter((item) => item.is_completed).map((item) => item.lesson_id));
  if (completed.size !== lessons.length) redirect("/admin/certificates?error=lessons");

  for (const quiz of quizzes ?? []) {
    const { data: attempts } = await admin.from("assessment_attempts")
      .select("score,max_score")
      .eq("assessment_id", quiz.id)
      .eq("student_id", enrollment.student_id)
      .eq("status", "submitted");
    const passed = (attempts ?? []).some((attempt) => attempt.max_score > 0 && attempt.score / attempt.max_score >= 0.6);
    if (!passed) redirect("/admin/certificates?error=quiz");
  }

  const year = new Date().getFullYear();
  const certificateNumber = `TRV-${year}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  const { error } = await admin.from("certificates").insert({
    enrollment_id: enrollment.id,
    student_id: enrollment.student_id,
    course_id: enrollment.course_id,
    certificate_number: certificateNumber,
  });
  if (error) redirect("/admin/certificates?error=save");

  revalidatePath("/admin/certificates");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/certificates");
  redirect("/admin/certificates?issued=1");
}
