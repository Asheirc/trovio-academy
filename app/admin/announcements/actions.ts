"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function publishAnnouncement(formData: FormData) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();
  const category = String(formData.get("category") || "general");
  const actionUrl = String(formData.get("action_url") || "").trim();

  if (title.length < 3 || title.length > 160 || !body || body.length > 5000) {
    redirect("/admin/announcements?error=validation");
  }
  if (!["general", "class", "exam", "assignment", "result"].includes(category)) {
    redirect("/admin/announcements?error=category");
  }
  if (actionUrl && (!actionUrl.startsWith("/") || actionUrl.startsWith("//"))) {
    redirect("/admin/announcements?error=url");
  }

  const { error } = await supabase.from("announcements").insert({
    title, body, category, action_url: actionUrl || null, audience: "all", created_by: userId,
  });
  if (error) redirect("/admin/announcements?error=save");

  revalidatePath("/admin/announcements");
  revalidatePath("/dashboard/notifications");
  redirect("/admin/announcements?sent=1");
}
