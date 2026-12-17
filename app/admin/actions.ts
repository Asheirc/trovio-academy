"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function createCourse(formData: FormData) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.role !== "admin") redirect("/dashboard?notice=admin-required");

  const title = String(formData.get("title") || "").trim();
  const slug = makeSlug(String(formData.get("slug") || title));
  const shortDescription = String(formData.get("short_description") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const category = String(formData.get("category") || "E-Commerce").trim();
  const level = String(formData.get("level") || "beginner");
  const language = String(formData.get("language") || "en");
  const priceInr = Number(formData.get("price_inr") || 0);
  const priceAed = Number(formData.get("price_aed") || 0);
  const status = String(formData.get("status") || "draft");

  if (!title || !slug || !shortDescription || !description) {
    redirect("/admin/courses/new?error=required");
  }
  if (!Number.isInteger(priceInr) || priceInr < 0 || !Number.isInteger(priceAed) || priceAed < 0) {
    redirect("/admin/courses/new?error=price");
  }
  if (!["beginner", "intermediate", "advanced", "all_levels"].includes(level)) {
    redirect("/admin/courses/new?error=level");
  }
  if (!["en", "ml", "ar"].includes(language)) {
    redirect("/admin/courses/new?error=language");
  }
  if (!["draft", "published"].includes(status)) {
    redirect("/admin/courses/new?error=status");
  }

  const { error } = await supabase.from("courses").insert({
    instructor_id: userId,
    title,
    slug,
    short_description: shortDescription,
    description,
    category,
    level,
    language,
    price_inr: priceInr,
    price_aed: priceAed,
    status,
    published_at: status === "published" ? new Date().toISOString() : null,
  });

  if (error) {
    const code = error.code === "23505" ? "slug" : "save";
    redirect(`/admin/courses/new?error=${code}`);
  }

  revalidatePath("/admin");
  revalidatePath("/courses");
  revalidatePath("/");
  redirect("/admin?created=1");
}
