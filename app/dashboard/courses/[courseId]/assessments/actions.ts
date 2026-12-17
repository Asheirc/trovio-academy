"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

async function getEnrolledStudent(courseId: string) {
  const session = await createClient();
  const { data: claims } = await session.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: enrollment } = await session.from("enrollments")
    .select("id").eq("student_id", userId).eq("course_id", courseId)
    .in("status", ["active", "completed"]).maybeSingle();
  if (!enrollment) redirect("/dashboard");
  return { userId, enrollment, admin: createAdminSupabaseClient() };
}

function safeUrl(value: string) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.toString() : null;
  } catch { return null; }
}

export async function submitQuiz(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const assessmentId = String(formData.get("assessment_id") || "");
  if (!courseId || !assessmentId) redirect("/dashboard");
  const { userId, enrollment, admin } = await getEnrolledStudent(courseId);
  const { data: assessment } = await admin.from("assessments").select("id,kind,status,course_id,total_marks,due_at")
    .eq("id", assessmentId).eq("course_id", courseId).maybeSingle();
  if (!assessment || assessment.kind !== "quiz" || assessment.status !== "published" || (assessment.due_at && new Date(assessment.due_at) < new Date())) redirect("/dashboard/courses/" + courseId + "/assessments");
  const { data: latestAttempt } = await admin.from("assessment_attempts").select("score,max_score").eq("assessment_id", assessmentId).eq("student_id", userId).order("submitted_at", { ascending: false }).limit(1).maybeSingle();
  if (latestAttempt && latestAttempt.max_score > 0 && latestAttempt.score / latestAttempt.max_score >= 0.6) redirect("/dashboard/courses/" + courseId + "/assessments/" + assessmentId + "?passed=1");

  const { data: questions } = await admin.from("assessment_questions").select("id,marks").eq("assessment_id", assessmentId).order("sort_order");
  if (!questions?.length) redirect(`/dashboard/courses/${courseId}/assessments`);

  const answers = [];
  let score = 0;
  for (const question of questions) {
    const selectedId = String(formData.get(`answer_${question.id}`) || "");
    const [{ data: option }, { data: key }] = selectedId ? await Promise.all([
      admin.from("assessment_options").select("id,question_id").eq("id", selectedId).eq("question_id", question.id).maybeSingle(),
      admin.from("assessment_answer_keys").select("correct_option_id").eq("question_id", question.id).maybeSingle(),
    ]) : [{ data: null }, { data: null }];
    const correct = !!option && option.id === key?.correct_option_id;
    const awarded = correct ? question.marks : 0;
    score += awarded;
    answers.push({ question_id: question.id, selected_option_id: option?.id ?? null, is_correct: correct, marks_awarded: awarded });
  }

  const { data: attempt, error } = await admin.from("assessment_attempts").insert({
    assessment_id: assessmentId, student_id: userId, status: "graded", score,
    max_score: questions.reduce((sum, question) => sum + question.marks, 0),
  }).select("id").single();
  if (error || !attempt) redirect(`/dashboard/courses/${courseId}/assessments/${assessmentId}?error=submit`);
  await admin.from("assessment_answers").insert(answers.map((answer) => ({ ...answer, attempt_id: attempt.id })));

  const maxScore = questions.reduce((sum, question) => sum + question.marks, 0);
  const passed = maxScore > 0 && score / maxScore >= 0.6;
  if (passed) {
    const { data: existingCertificate } = await admin.from("certificates").select("id").eq("assessment_id", assessmentId).eq("student_id", userId).maybeSingle();
    if (!existingCertificate) {
      const certificateNumber = `TRV-${new Date().getFullYear()}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
      await admin.from("certificates").insert({ enrollment_id: enrollment.id, student_id: userId, course_id: courseId, assessment_id: assessmentId, certificate_number: certificateNumber });
    }
  }

  revalidatePath("/dashboard/certificates");
  revalidatePath(`/dashboard/courses/${courseId}/assessments`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments/${assessmentId}`);
  redirect(`/dashboard/courses/${courseId}/assessments/${assessmentId}?submitted=1`);
}

export async function submitAssignment(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const assessmentId = String(formData.get("assessment_id") || "");
  const submissionText = String(formData.get("submission_text") || "").trim();
  const rawUrl = String(formData.get("submission_url") || "").trim();
  const submissionUrl = safeUrl(rawUrl);
  if (!courseId || !assessmentId || (!submissionText && !rawUrl) || (rawUrl && !submissionUrl)) {
    redirect(`/dashboard/courses/${courseId}/assessments/${assessmentId}?error=invalid`);
  }
  const { userId, admin } = await getEnrolledStudent(courseId);
  const { data: assessment } = await admin.from("assessments").select("id,kind,status,course_id,due_at")
    .eq("id", assessmentId).eq("course_id", courseId).maybeSingle();
  if (!assessment || assessment.kind !== "assignment" || assessment.status !== "published" || (assessment.due_at && new Date(assessment.due_at) < new Date())) {
    redirect(`/dashboard/courses/${courseId}/assessments`);
  }
  const { data: previous } = await admin.from("assignment_submissions").select("id,status").eq("assessment_id", assessmentId).eq("student_id", userId).order("submitted_at", { ascending: false }).limit(1).maybeSingle();
  if (previous && previous.status !== "failed") redirect("/dashboard/courses/" + courseId + "/assessments/" + assessmentId + "?error=already");
  const { error } = await admin.from("assignment_submissions").insert({
    assessment_id: assessmentId, student_id: userId,
    submission_text: submissionText || null, submission_url: submissionUrl,
  });
  if (error) redirect(`/dashboard/courses/${courseId}/assessments/${assessmentId}?error=already`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments/${assessmentId}`);
  revalidatePath(`/admin/courses/${courseId}/assessments`);
  redirect(`/dashboard/courses/${courseId}/assessments/${assessmentId}?submitted=1`);
}
