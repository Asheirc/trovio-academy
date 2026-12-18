import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "../logout-button";

export default async function RecordedClassesPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const [{ data: profile }, { data: classes }, { data: enrollments }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
    supabase.from("live_classes")
      .select("id,title,course_id,scheduled_at,duration_minutes,recording_status")
      .eq("recording_status", "ready").order("scheduled_at", { ascending: false }),
    supabase.from("enrollments").select("course_id").eq("student_id", userId).in("status", ["active", "completed"]),
  ]);
  const enrolledCourseIds = new Set((enrollments || []).map((item) => item.course_id));
  const visibleClasses = profile?.role === "admin"
    ? (classes || [])
    : (classes || []).filter((item) => enrolledCourseIds.has(item.course_id));
  const courseIds = [...new Set((classes || []).map((item) => item.course_id))];
  const { data: courses } = courseIds.length
    ? await supabase.from("courses").select("id,title").in("id", courseIds)
    : { data: [] as { id: string; title: string }[] };
  const courseNames = new Map((courses || []).map((course) => [course.id, course.title]));

  return <main className="dashboard-page">
    <header className="dashboard-topbar">
      <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
      <div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><Link href="/dashboard/live-classes">Live classes</Link>{profile?.role === "admin" && <Link href="/admin/live-classes">Manage</Link>}<LogoutButton/></div>
    </header>
    <section className="dashboard-panel live-student-panel">
      <p className="eyebrow">TROVIO ACADEMY · CLASS REPLAYS</p>
      <h1>Recorded classes.</h1>
      <p className="dashboard-intro">Rewatch completed lessons whenever you need a refresher.</p>
      {!visibleClasses.length
        ? <div className="dashboard-empty"><span className="dashboard-empty-icon">▶</span><h2>No recordings available yet.</h2><p>Once a live class has finished processing, its replay will appear here.</p><Link className="button button-light" href="/dashboard/live-classes">View live classes <span>↗</span></Link></div>
        : <div className="live-student-list">{visibleClasses.map((item) => <article className="live-student-card" key={item.id}>
          <div className="live-student-card-top"><span className="admin-status live-status-ended">Recording ready</span><span>{item.duration_minutes} min class</span></div>
          <h2>{item.title}</h2><p className="live-course-name">{courseNames.get(item.course_id) || "Your course"}</p>
          <div className="live-student-card-bottom"><span>{new Date(item.scheduled_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}</span><Link className="button button-green button-small" href={"/dashboard/recorded-classes/" + item.id}>Watch replay <span>▶</span></Link></div>
        </article>)}</div>}
    </section>
    <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
