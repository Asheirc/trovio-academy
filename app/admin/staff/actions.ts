"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { requireModuleAccess } from "@/lib/auth/staff-access";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/staff");
}

async function requirePeopleManager() {
  await requireModuleAccess("people");
}

export async function createStaffAccount(formData: FormData) {
  await requireAdmin();
  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (fullName.length < 2 || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/admin/staff?error=details");

  const admin = createAdminSupabaseClient();
  const { data: existingUsers, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) redirect("/admin/staff?error=lookup");
  if (existingUsers.users.some((user) => user.email?.toLowerCase() === email)) redirect("/admin/staff?error=exists");

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://trovio-academy.vercel.app";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, department: "People Operations" },
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });
  if (error || !data.user) redirect("/admin/staff?error=invite");

  const { error: profileError } = await admin.from("profiles").upsert({
    id: data.user.id, full_name: fullName, role: "staff", staff_approval_status: "approved",
  }, { onConflict: "id" });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    redirect("/admin/staff?error=profile");
  }
  revalidatePath("/admin/staff");
  redirect("/admin/staff?created=1");
}

export async function reviewStaffApplication(formData: FormData) {
  await requirePeopleManager();
  const userId = String(formData.get("user_id") || "");
  const decision = String(formData.get("decision") || "");
  if (!/^[0-9a-f-]{36}$/i.test(userId) || !["approved", "rejected"].includes(decision)) redirect("/admin/staff?error=review");

  const admin = createAdminSupabaseClient();
  const { data: applicant, error: lookupError } = await admin.from("profiles")
    .select("id,role,staff_approval_status").eq("id", userId).maybeSingle();
  if (lookupError || !applicant || applicant.role !== "staff" || applicant.staff_approval_status !== "pending") {
    redirect("/admin/staff?error=review");
  }
  const { error } = await admin.from("profiles").update({ staff_approval_status: decision, updated_at: new Date().toISOString() }).eq("id", userId);
  if (error) redirect("/admin/staff?error=review");
  revalidatePath("/admin/staff");
  revalidatePath("/staff");
  redirect(`/admin/staff?reviewed=${decision}`);
}

export async function assignStaffRoles(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("user_id") || "");
  const roles = formData.getAll("staff_roles").map((value) => String(value));
  const courseIds = [...new Set(formData.getAll("course_ids").map((value) => String(value)))];
  const allowed = new Set(["hr_manager","student_support","instructor","exam_manager","certificate_manager","announcement_manager","live_class_manager"]);
  if (!/^[0-9a-f-]{36}$/i.test(userId) || roles.some((role) => !allowed.has(role))) redirect("/admin/staff?error=roles");

  const admin = createAdminSupabaseClient();
  const { data: target, error: lookupError } = await admin.from("profiles")
    .select("id,role,staff_approval_status").eq("id", userId).maybeSingle();
  if (lookupError || !target || target.role !== "staff" || target.staff_approval_status !== "approved") {
    redirect("/admin/staff?error=roles");
  }
  if (roles.includes("instructor")) {
    if (courseIds.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) redirect("/admin/staff?error=roles");
    const { data: validCourses, error: courseLookupError } = await admin.from("courses").select("id").in("id", courseIds);
    if (courseLookupError || (validCourses ?? []).length !== courseIds.length) redirect("/admin/staff?error=roles");
  }
  const { error } = await admin.from("profiles").update({ staff_roles: [...new Set(roles)], updated_at: new Date().toISOString() }).eq("id", userId);
  if (error) redirect("/admin/staff?error=roles");

  if (roles.includes("instructor")) {
    const { error: clearError } = await admin.from("courses").update({ instructor_id: null }).eq("instructor_id", userId);
    if (clearError) redirect("/admin/staff?error=roles");
    if (courseIds.length) {
      const { error: assignError } = await admin.from("courses").update({ instructor_id: userId }).in("id", courseIds);
      if (assignError) redirect("/admin/staff?error=roles");
    }
  } else {
    const { error: clearError } = await admin.from("courses").update({ instructor_id: null }).eq("instructor_id", userId);
    if (clearError) redirect("/admin/staff?error=roles");
  }
  revalidatePath("/admin/staff");
  revalidatePath("/staff");
  redirect("/admin/staff?roles=updated");
}
