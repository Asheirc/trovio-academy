"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireModuleAccess } from "@/lib/auth/staff-access";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

async function requireAdmin(courseId: string) {
  const access = await requireModuleAccess("exams");
  const admin = createAdminSupabaseClient();
  if (!access.isAdmin && !access.profile.staff_roles?.includes("exam_manager")) {
    const { data: course } = await admin.from("courses").select("id").eq("id", courseId).eq("instructor_id", access.userId).maybeSingle();
    if (!course) redirect("/staff");
  }
  return admin;
}

function safeUrl(value: string) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.toString() : null;
  } catch { return null; }
}

export async function createAssessment(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const title = String(formData.get("title") || "").trim();
  const kind = String(formData.get("kind") || "");
  const instructions = String(formData.get("instructions") || "").trim();
  const dueRaw = String(formData.get("due_at") || "").trim();
  const dueAt = dueRaw ? new Date(dueRaw) : null;
  const assignmentMarks = Number(formData.get("total_marks") || 0);
  if (!courseId || !title || !["quiz", "assignment"].includes(kind) || (dueRaw && (!dueAt || Number.isNaN(dueAt.getTime()))) || (kind === "assignment" && (!Number.isInteger(assignmentMarks) || assignmentMarks < 1 || assignmentMarks > 10000))) {
    redirect(`/admin/courses/${courseId}/assessments?error=invalid`);
  }

  const admin = await requireAdmin(courseId);
  const { data: course } = await admin.from("courses").select("id").eq("id", courseId).maybeSingle();
  if (!course) redirect("/admin");

  const { data: assessment, error } = await admin.from("assessments").insert({
    course_id: courseId, title, kind, instructions: instructions || null,
    due_at: dueAt?.toISOString() ?? null, status: "draft", total_marks: kind === "assignment" ? assignmentMarks : 0,
  }).select("id").single();

  if (error || !assessment) redirect(`/admin/courses/${courseId}/assessments?error=save`);

  if (kind === "quiz") {
    const prompts = formData.getAll("question_prompt").map((value) => String(value).trim()).filter(Boolean);
    if (prompts.length < 1 || prompts.length > 10) {
      await admin.from("assessments").delete().eq("id", assessment.id);
      redirect(`/admin/courses/${courseId}/assessments?error=questions`);
    }

    let totalMarks = 0;
    for (let index = 0; index < prompts.length; index++) {
      const options = [0,1,2,3].map((optionIndex) => String(formData.get(`question_${index}_option_${optionIndex}`) || "").trim());
      const correctIndex = Number(formData.get(`question_${index}_correct`));
      const marks = Number(formData.get(`question_${index}_marks`) || 1);
      if (options.some((option) => !option) || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3 || !Number.isInteger(marks) || marks < 1 || marks > 100) {
        await admin.from("assessments").delete().eq("id", assessment.id);
        redirect(`/admin/courses/${courseId}/assessments?error=questions`);
      }
      const { data: question, error: questionError } = await admin.from("assessment_questions").insert({
        assessment_id: assessment.id, prompt: prompts[index], marks, sort_order: index,
      }).select("id").single();
      if (questionError || !question) {
        await admin.from("assessments").delete().eq("id", assessment.id);
        redirect(`/admin/courses/${courseId}/assessments?error=save`);
      }
      const { data: insertedOptions, error: optionError } = await admin.from("assessment_options").insert(
        options.map((label, sort_order) => ({ question_id: question.id, label, sort_order }))
      ).select("id,sort_order");
      if (optionError || !insertedOptions) {
        await admin.from("assessments").delete().eq("id", assessment.id);
        redirect(`/admin/courses/${courseId}/assessments?error=save`);
      }
      const correct = insertedOptions.find((option) => option.sort_order === correctIndex);
      if (!correct) {
        await admin.from("assessments").delete().eq("id", assessment.id);
        redirect(`/admin/courses/${courseId}/assessments?error=save`);
      }
      const { error: keyError } = await admin.from("assessment_answer_keys").insert({ question_id: question.id, correct_option_id: correct.id });
      if (keyError) {
        await admin.from("assessments").delete().eq("id", assessment.id);
        redirect(`/admin/courses/${courseId}/assessments?error=save`);
      }
      totalMarks += marks;
    }
    await admin.from("assessments").update({ total_marks: totalMarks }).eq("id", assessment.id);
  }

  revalidatePath(`/admin/courses/${courseId}/assessments`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments`);
  redirect(`/admin/courses/${courseId}/assessments?saved=created`);
}

export async function publishAssessment(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const assessmentId = String(formData.get("assessment_id") || "");
  const admin = await requireAdmin(courseId);
  const { data: assessment } = await admin.from("assessments").select("id,kind").eq("id", assessmentId).eq("course_id", courseId).maybeSingle();
  if (!assessment) redirect(`/admin/courses/${courseId}/assessments?error=missing`);
  if (assessment.kind === "quiz") {
    const { count } = await admin.from("assessment_questions").select("id", { count: "exact", head: true }).eq("assessment_id", assessmentId);
    if (!count) redirect(`/admin/courses/${courseId}/assessments?error=questions`);
  }
  await admin.from("assessments").update({ status: "published", updated_at: new Date().toISOString() }).eq("id", assessmentId);
  revalidatePath(`/admin/courses/${courseId}/assessments`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments`);
  redirect(`/admin/courses/${courseId}/assessments?saved=published`);
}

export async function closeAssessment(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const assessmentId = String(formData.get("assessment_id") || "");
  const admin = await requireAdmin(courseId);
  await admin.from("assessments").update({ status: "closed", updated_at: new Date().toISOString() }).eq("id", assessmentId).eq("course_id", courseId);
  revalidatePath(`/admin/courses/${courseId}/assessments`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments`);
  redirect(`/admin/courses/${courseId}/assessments?saved=closed`);
}

export async function reviewAssignment(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const submissionId = String(formData.get("submission_id") || "");
  const score = Number(formData.get("score"));
  const feedback = String(formData.get("feedback") || "").trim();
  const admin = await requireAdmin(courseId);
  const { data: submission } = await admin.from("assignment_submissions").select("id,assessment_id,student_id").eq("id", submissionId).maybeSingle();
  if (!submission || !Number.isInteger(score) || score < 0) redirect(`/admin/courses/${courseId}/assessments?error=review`);
  const { data: assessment } = await admin.from("assessments").select("total_marks,course_id").eq("id", submission.assessment_id).maybeSingle();
  if (!assessment || assessment.course_id !== courseId || score > assessment.total_marks) redirect(`/admin/courses/${courseId}/assessments?error=review`);
  await admin.from("assignment_submissions").update({
    score, feedback: feedback || null, status: score / assessment.total_marks >= 0.6 ? "passed" : "failed", reviewed_at: new Date().toISOString(),
  }).eq("id", submissionId);
  if (assessment.total_marks > 0 && score / assessment.total_marks >= 0.6) {
    const { data: enrollment } = await admin.from("enrollments").select("id").eq("student_id", submission.student_id).eq("course_id", courseId).in("status", ["active", "completed"]).maybeSingle();
    const { data: existing } = await admin.from("certificates").select("id").eq("assessment_id", submission.assessment_id).eq("student_id", submission.student_id).maybeSingle();
    if (!existing && enrollment) {
      const certificateNumber = "TRV-" + new Date().getFullYear() + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
      await admin.from("certificates").insert({ enrollment_id: null, student_id: submission.student_id, course_id: courseId, assessment_id: submission.assessment_id, certificate_number: certificateNumber });
    }
  }
  revalidatePath("/dashboard/certificates");
  revalidatePath(`/admin/courses/${courseId}/assessments`);
  revalidatePath(`/dashboard/courses/${courseId}/assessments`);
  redirect(`/admin/courses/${courseId}/assessments?saved=reviewed`);
}
