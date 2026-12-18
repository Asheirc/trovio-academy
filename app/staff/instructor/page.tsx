import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../dashboard/logout-button";

export default async function InstructorWorkspacePage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role,staff_approval_status,staff_roles,full_name").eq("id", userId).maybeSingle();
  if (profile?.role === "admin") redirect("/admin");
  if (profile?.role !== "staff" || profile.staff_approval_status !== "approved" || !profile.staff_roles?.includes("instructor")) redirect("/staff");
  const admin = createAdminSupabaseClient();
  const [{ data: courses }, { data: classes }] = await Promise.all([
    admin.from("courses").select("id,title,status,short_description").eq("instructor_id", userId).order("title"),
    admin.from("live_classes").select("id,title,course_id,scheduled_at,status").eq("created_by", userId).order("scheduled_at", { ascending: false }).limit(20),
  ]);
  const courseMap = new Map((courses ?? []).map((course) => [course.id, course.title]));
  return <main className="dashboard-page">
    <header className="dashboard-topbar"><Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="dashboard-top-actions"><Link href="/staff">Staff home</Link><LogoutButton /></div></header>
    <section className="dashboard-panel">
      <p className="eyebrow">INSTRUCTOR WORKSPACE</p><h1>Assigned courses</h1><p className="dashboard-intro">Manage the learning content for courses assigned to you. You can only open your assigned courses.</p>
      <div style={{display:"grid",gap:14,marginTop:24}}>
        {(courses ?? []).map((course) => <article key={course.id} className="dashboard-empty" style={{marginTop:0}}><p className="eyebrow">{course.status.toUpperCase()}</p><h2>{course.title}</h2><p>{course.short_description || "Assigned course"}</p><div style={{display:"flex",gap:12,flexWrap:"wrap"}}><Link className="text-link" href={"/admin/courses/"+course.id}>Manage lessons →</Link><Link className="text-link" href={"/admin/courses/"+course.id+"/assessments"}>Exams & assignments →</Link></div></article>)}
        {!courses?.length && <div className="dashboard-empty"><h2>No courses assigned yet</h2><p>Ask the Academy administrator to assign one or more courses from People Ops.</p></div>}
      </div>
      <section style={{marginTop:32}}><p className="eyebrow">YOUR LIVE CLASSES</p><div style={{display:"grid",gap:10}}>{(classes ?? []).map((item) => <article key={item.id} className="dashboard-empty" style={{marginTop:0}}><strong>{item.title}</strong><p>{courseMap.get(item.course_id) || "Course"} · {new Date(item.scheduled_at).toLocaleString("en-GB")}</p><span>{item.status}</span><Link className="text-link" href={"/live/"+item.id}>Open classroom →</Link></article>)}{!classes?.length && <p>No live classes created yet.</p>}</div><Link className="text-link" href="/admin/live-classes">Manage live classes →</Link></section>
    </section><footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
