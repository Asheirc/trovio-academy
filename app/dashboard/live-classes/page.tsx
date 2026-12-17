import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "../logout-button";

export default async function StudentLiveClassesPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { data: classes }] = await Promise.all([
    supabase.from("profiles").select("full_name,role").eq("id", userId).maybeSingle(),
    supabase.from("live_classes").select("id,title,course_id,scheduled_at,duration_minutes,status,description,time_zone,recording_status").order("scheduled_at", { ascending: true }),
  ]);
  const courseIds = [...new Set((classes || []).map((item) => item.course_id))];
  const { data: courses } = courseIds.length ? await supabase.from("courses").select("id,title").in("id", courseIds) : { data: [] as { id: string; title: string }[] };
  const courseNames = new Map((courses || []).map((course) => [course.id, course.title]));
  return <main className="dashboard-page">
    <header className="dashboard-topbar">
      <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
      <div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><Link href="/dashboard/recorded-classes">Recorded classes</Link>{profile?.role === "admin" && <Link href="/admin/live-classes">Manage live classes</Link>}<LogoutButton/></div>
    </header>
    <section className="dashboard-panel live-student-panel">
      <p className="eyebrow">TROVIO ACADEMY · LIVE LEARNING</p><h1>Live classes.</h1>
      <p className="dashboard-intro">Join your scheduled interactive classes, ask questions and learn with your instructor.</p>
      {!classes?.length ? <div className="dashboard-empty"><span className="dashboard-empty-icon">◉</span><h2>No live classes yet.</h2><p>Classes for your enrolled programmes will appear here when they are scheduled.</p><Link className="button button-light" href="/dashboard">Back to dashboard <span>↗</span></Link></div> :
        <div className="live-student-list">{classes.map((item) => <article className="live-student-card" key={item.id}>
          <div className="live-student-card-top"><span className={"admin-status live-status-" + item.status}>{item.status}</span><span>{item.duration_minutes} min</span></div>
          <h2>{item.title}</h2><p className="live-course-name">{courseNames.get(item.course_id) || "Your course"}</p>
          {item.description && <p>{item.description}</p>}
          <div className="live-student-card-bottom"><span>{new Date(item.scheduled_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: item.time_zone })} {item.time_zone}</span>
            {item.status === "ended" || item.status === "cancelled"
              ? item.recording_status === "ready" ? <Link className="button button-green button-small" href={"/dashboard/recorded-classes/" + item.id}>Watch replay <span>▶</span></Link> : <span className="live-muted">{item.recording_status === "processing" ? "Recording processing…" : "Class ended"}</span>
              : <Link className="button button-green button-small" href={"/live/" + item.id}>Join class <span>↗</span></Link>}
          </div>
        </article>)}</div>}
    </section>
    <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
