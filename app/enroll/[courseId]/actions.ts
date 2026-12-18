"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function enrolInCourse(formData: FormData) {
  const courseId = String(formData.get("course_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) redirect("/courses");

  const session = await createClient();
  const { data: authData } = await session.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) redirect(`/login?courseId=${courseId}`);

  const studentName = String(formData.get("student_name") || "").trim();
  const studentPhone = String(formData.get("student_phone") || "").trim();
  const studentEmail = String(formData.get("student_email") || "").trim().toLowerCase();
  if (studentName.length < 2 || studentName.length > 120 || !/^[+()0-9.\s-]{7,24}$/.test(studentPhone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail) || studentEmail.length > 254) {
    redirect(`/enroll/${courseId}?error=failed`);
  }

  const { data: course } = await session.from("courses")
    .select("id").eq("id", courseId).eq("status", "published")
    .not("published_at", "is", null).maybeSingle();
  if (!course) redirect("/courses");

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin.from("enrollments")
    .select("id,status").eq("student_id", userId).eq("course_id", courseId).maybeSingle();

  if (existing?.status === "active" || existing?.status === "completed") {
    redirect(`/dashboard/courses/${courseId}`);
  }
  const studentDetails = { student_name: studentName, student_phone: studentPhone, student_email: studentEmail };
  const result = existing
    ? await admin.from("enrollments").update({ ...studentDetails, status: "pending", enrolled_at: new Date().toISOString() }).eq("id", existing.id)
    : await admin.from("enrollments").insert({ student_id: userId, course_id: courseId, status: "pending", ...studentDetails });

  if (result.error) redirect(`/enroll/${courseId}?error=failed`);
  revalidatePath("/admin/students");
  revalidatePath("/dashboard");
  redirect(`/enroll/${courseId}?pending=1`);
}
