import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../logout-button";

type Props = { params: Promise<{ classId: string }> };

export default async function RecordedClassPage({ params }: Props) {
  const { classId } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: liveClass } = await supabase.from("live_classes")
    .select("id,title,course_id,recording_path,recording_status")
    .eq("id", classId).maybeSingle();
  if (!liveClass) redirect("/dashboard/recorded-classes");

  if (liveClass.recording_status !== "ready" || !liveClass.recording_path) {
    redirect("/dashboard/recorded-classes");
  }

  const { data: course } = await supabase.from("courses").select("title").eq("id", liveClass.course_id).maybeSingle();
  const adminClient = createAdminSupabaseClient();
  const { data: signed, error } = await adminClient.storage.from("class-recordings")
    .createSignedUrl(liveClass.recording_path, 60 * 60);
  if (error || !signed?.signedUrl) {
    return <main className="dashboard-page"><section className="dashboard-panel"><h1>Recording unavailable</h1><p>Please try again later.</p><Link href="/dashboard/recorded-classes">Back to recordings</Link></section></main>;
  }

  return <main className="dashboard-page">
    <header className="dashboard-topbar">
      <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
      <div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><LogoutButton /></div>
    </header>
    <section className="dashboard-panel live-student-panel">
      <p className="eyebrow">TROVIO ACADEMY · CLASS REPLAY</p>
      <h1>{liveClass.title}</h1>
      <p className="dashboard-intro">{course?.title || "Your course"}</p>
      <video controls playsInline preload="metadata" style={{ width: "100%", maxHeight: "72vh", borderRadius: 18, background: "#101815" }}>
        <source src={signed.signedUrl} type="video/mp4" />
        Your browser does not support video playback.
      </video>
      <p style={{ marginTop: 18 }}><Link className="live-back-link" href="/dashboard/recorded-classes">← Back to recorded classes</Link></p>
    </section>
    <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
