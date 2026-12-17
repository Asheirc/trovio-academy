"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  const sessionClient = await createClient();
  const { data: claims } = await sessionClient.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await sessionClient.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");
}

export async function approveEnrollment(formData: FormData) {
  await requireAdmin();
  const enrollmentId = String(formData.get("enrollment_id") || "");
  if (!enrollmentId) redirect("/admin/students?error=required");
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("enrollments").update({ status: "active" }).eq("id", enrollmentId).eq("status", "pending");
  if (error) redirect("/admin/students?error=approve");
  revalidatePath("/admin/students");
  revalidatePath("/dashboard");
  redirect("/admin/students?approved=1");
}

export async function createEnrollment(formData: FormData) {
  await requireAdmin();
  const studentId = String(formData.get("student_id") || "");
  const courseId = String(formData.get("course_id") || "");
  if (!studentId || !courseId) redirect("/admin/students?error=required");

  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("enrollments").upsert({
    student_id: studentId,
    course_id: courseId,
    status: "active",
  }, { onConflict: "student_id,course_id" });

  if (error) redirect(error.code === "23505" ? "/admin/students?error=exists" : "/admin/students?error=save");
  revalidatePath("/admin/students");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/live-classes");
  revalidatePath("/dashboard/recorded-classes");
  redirect("/admin/students?created=1");
}
