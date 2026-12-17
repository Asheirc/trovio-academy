import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LiveRoom from "./live-room";

type Props = { params: Promise<{ classId: string }> };

export default async function LiveClassPage({ params }: Props) {
  const { classId } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: liveClass } = await supabase.from("live_classes")
    .select("id,title,course_id,status,scheduled_at").eq("id", classId).maybeSingle();

  if (!liveClass) return <main className="live-page"><div className="live-state"><h2>Class not found</h2><p>This class may not exist or you may not be enrolled.</p><Link className="live-back-link" href="/dashboard">Back to dashboard</Link></div></main>;

  const { data: course } = await supabase.from("courses").select("title").eq("id", liveClass.course_id).maybeSingle();
  const unavailable = liveClass.status === "ended" || liveClass.status === "cancelled";

  return <main className="live-page">
    <header className="live-topbar">
      <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
      <div className="live-top-title"><span>{course?.title || "Course classroom"}</span><strong>{liveClass.title}</strong></div>
      <Link className="live-exit-link" href="/dashboard/live-classes">Exit classroom</Link>
    </header>
    {unavailable ? <div className="live-state"><h2>This class is not available</h2><p>The session has ended or was cancelled.</p><Link className="live-back-link" href="/dashboard/live-classes">Back to live classes</Link></div> : <LiveRoom classId={liveClass.id} />}
  </main>;
}
