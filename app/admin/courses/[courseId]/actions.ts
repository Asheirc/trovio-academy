"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireModuleAccess } from "@/lib/auth/staff-access";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

async function requireAdmin(courseId: string) {
  const access = await requireModuleAccess("teaching");
  const admin = createAdminSupabaseClient();
  if (!access.isAdmin) {
    const { data: course } = await admin.from("courses").select("id").eq("id", courseId).eq("instructor_id", access.userId).maybeSingle();
    if (!course) redirect("/staff");
  }
  return admin;
}

function safeUrl(value: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function updateSection(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const sectionId = String(formData.get("section_id") || "");
  const title = String(formData.get("title") || "").trim();
  if (!courseId || !sectionId || !title) redirect(`/admin/courses/${courseId}?error=section-required`);
  const admin = await requireAdmin(courseId);
  const { error } = await admin.from("course_sections").update({ title }).eq("id", sectionId).eq("course_id", courseId);
  if (error) redirect(`/admin/courses/${courseId}?error=section-save`);
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/courses/${courseId}`);
  revalidatePath(`/dashboard/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=section-updated`);
}

export async function createSection(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const title = String(formData.get("title") || "").trim();
  if (!courseId || !title) redirect(`/admin/courses/${courseId}?error=section-required`);
  const admin = await requireAdmin(courseId);
  const { data: course } = await admin.from("courses").select("id").eq("id", courseId).maybeSingle();
  if (!course) redirect("/admin");
  const { data: existing } = await admin.from("course_sections").select("sort_order").eq("course_id", courseId).order("sort_order", { ascending: false }).limit(1);
  const sortOrder = (existing?.[0]?.sort_order ?? -1) + 1;
  const { error } = await admin.from("course_sections").insert({ course_id: courseId, title, sort_order: sortOrder });
  if (error) redirect(`/admin/courses/${courseId}?error=section-save`);
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/dashboard/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=section`);
}

export async function createLesson(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const sectionId = String(formData.get("section_id") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const rawVideoUrl = String(formData.get("video_url") || "").trim();
  const videoUrl = safeUrl(rawVideoUrl);
  const duration = Number(formData.get("duration_minutes") || 0);
  const resourceTitle = String(formData.get("resource_title") || "").trim();
  const resourceUrlRaw = String(formData.get("resource_url") || "").trim();
  const resourceUrl = safeUrl(resourceUrlRaw);

  if (!courseId || !sectionId || !title) redirect(`/admin/courses/${courseId}?error=lesson-required`);
  if ((rawVideoUrl && !videoUrl) || (resourceUrlRaw && !resourceUrl) || !Number.isInteger(duration) || duration < 0 || duration > 10000) {
    redirect(`/admin/courses/${courseId}?error=lesson-invalid`);
  }

  const admin = await requireAdmin(courseId);
  const { data: section } = await admin.from("course_sections").select("id,course_id").eq("id", sectionId).eq("course_id", courseId).maybeSingle();
  if (!section) redirect(`/admin/courses/${courseId}?error=section-missing`);
  const { data: existing } = await admin.from("lessons").select("sort_order").eq("section_id", sectionId).order("sort_order", { ascending: false }).limit(1);
  const resources = resourceUrl ? [{ title: resourceTitle || "Study material", url: resourceUrl }] : [];
  const { error } = await admin.from("lessons").insert({
    section_id: sectionId,
    course_id: courseId,
    title,
    description: description || null,
    video_url: videoUrl,
    duration_seconds: duration * 60,
    sort_order: (existing?.[0]?.sort_order ?? -1) + 1,
    is_preview: formData.get("is_preview") === "on",
    resources,
  });
  if (error) redirect(`/admin/courses/${courseId}?error=lesson-save`);
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/dashboard/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=lesson`);
}

export async function deleteLesson(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const lessonId = String(formData.get("lesson_id") || "");
  const admin = await requireAdmin(courseId);
  await admin.from("lessons").delete().eq("id", lessonId).eq("course_id", courseId);
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/dashboard/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=deleted`);
}

export async function deleteSection(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const sectionId = String(formData.get("section_id") || "");
  const admin = await requireAdmin(courseId);
  await admin.from("lessons").delete().eq("section_id", sectionId).eq("course_id", courseId);
  await admin.from("course_sections").delete().eq("id", sectionId).eq("course_id", courseId);
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/dashboard/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=deleted`);
}


export async function setCourseStatus(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  const status = String(formData.get("status") || "");
  if (!courseId || !["draft", "published"].includes(status)) redirect("/admin");

  const access = await requireModuleAccess("teaching");
  if (!access.isAdmin) redirect("/staff");
  const admin = createAdminSupabaseClient();
  const { data: course } = await admin.from("courses").select("id").eq("id", courseId).maybeSingle();
  if (!course) redirect("/admin");

  const { error } = await admin.from("courses").update({
    status,
    published_at: status === "published" ? new Date().toISOString() : null,
  }).eq("id", courseId);

  if (error) redirect(`/admin/courses/${courseId}?error=publish`);

  revalidatePath("/admin");
  revalidatePath("/courses");
  revalidatePath("/");
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=${status}`);
}
