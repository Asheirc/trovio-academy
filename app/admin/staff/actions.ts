"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  const session = await createClient();
  const { data: claims } = await session.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await session.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");
}

export async function createStaffAccount(formData: FormData) {
  await requireAdmin();

  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (fullName.length < 2 || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/admin/staff?error=details");
  }

  const admin = createAdminSupabaseClient();
  const { data: existingUsers, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) redirect("/admin/staff?error=lookup");
  if (existingUsers.users.some((user) => user.email?.toLowerCase() === email)) {
    redirect("/admin/staff?error=exists");
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://trovio-academy.vercel.app";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, department: "People Operations" },
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });
  if (error || !data.user) {
    redirect("/admin/staff?error=invite");
  }

  const { error: profileError } = await admin.from("profiles").upsert({
    id: data.user.id,
    full_name: fullName,
    role: "staff",
  }, { onConflict: "id" });

  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    redirect("/admin/staff?error=profile");
  }

  revalidatePath("/admin/staff");
  redirect("/admin/staff?created=1");
}
