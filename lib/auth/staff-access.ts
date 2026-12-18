import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type StaffModule = "people" | "students" | "teaching" | "exams" | "certificates" | "announcements" | "live_classes";

const MODULE_ROLES: Record<StaffModule, string[]> = {
  people: ["hr_manager"],
  students: ["student_support"],
  teaching: ["instructor"],
  exams: ["exam_manager", "instructor"],
  certificates: ["certificate_manager"],
  announcements: ["announcement_manager"],
  live_classes: ["live_class_manager", "instructor"],
};

export async function requireModuleAccess(module: StaffModule) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role,staff_approval_status,staff_roles")
    .eq("id", userId)
    .maybeSingle();

  if (error || !profile) redirect("/dashboard");
  if (profile.role === "admin") return { supabase, userId, isAdmin: true, profile };
  if (profile.role !== "staff") redirect("/dashboard");
  if (profile.staff_approval_status !== "approved") redirect("/staff");
  const roles = Array.isArray(profile.staff_roles) ? profile.staff_roles : [];
  if (!MODULE_ROLES[module].some((role) => roles.includes(role))) redirect("/staff");
  return { supabase, userId, isAdmin: false, profile };
}

export async function getCurrentStaffProfile() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles")
    .select("id,role,staff_approval_status,staff_roles,full_name")
    .eq("id", userId).maybeSingle();
  return { supabase, userId, profile };
}
