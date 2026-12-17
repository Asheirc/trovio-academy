"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function markAnnouncementRead(formData: FormData) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const announcementId = String(formData.get("announcement_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(announcementId)) redirect("/dashboard/notifications");

  await supabase.from("announcement_reads").upsert(
    { announcement_id: announcementId, student_id: userId, read_at: new Date().toISOString() },
    { onConflict: "announcement_id,student_id" }
  );
  revalidatePath("/dashboard/notifications");
}
