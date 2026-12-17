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

  const { data: course } = await session.from("courses")
    .select("id").eq("id", courseId).eq("status", "published")
    .not("published_at", "is", null).maybeSingle();
  if (!course) redirect("/courses");

  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("enrollments").upsert({
    student_id: userId,
    course_id: courseId,
    status: "active",
  }, { onConflict: "student_id,course_id" });

  if (error) redirect(`/enroll/${courseId}?error=failed`);
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/courses/${courseId}`);
  redirect(`/dashboard/courses/${courseId}`);
}
