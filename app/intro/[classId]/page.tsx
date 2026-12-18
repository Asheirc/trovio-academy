import Link from "next/link";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import GuestIntroJoin from "./guest-intro-join";

type Props = { params: Promise<{ classId: string }> };

export default async function PublicIntroClassPage({ params }: Props) {
  const { classId } = await params;
  const supabase = createAdminSupabaseClient();
  const { data: liveClass } = await supabase.from("live_classes")
    .select("id,title,status,public_intro").eq("id", classId).eq("public_intro", true).maybeSingle();

  if (!liveClass) return <main className="live-state"><h2>Introduction class not found</h2><p>This invitation link may be invalid.</p><Link className="live-back-link" href="/">Back to TROVIO Academy</Link></main>;
  if (liveClass.status !== "live") return <main className="live-state"><span className="live-state-icon">◷</span><h2>{liveClass.title}</h2><p>{liveClass.status === "ended" || liveClass.status === "cancelled" ? "This introduction session has ended." : "This free introduction class is not live yet. Please return when the session begins."}</p><Link className="live-back-link" href="/">TROVIO Academy</Link></main>;
  return <GuestIntroJoin classId={liveClass.id} title={liveClass.title} />;
}
