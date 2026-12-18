import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../dashboard/logout-button";

export default async function ExamManagerWorkspacePage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role,staff_approval_status,staff_roles").eq("id", userId).maybeSingle();
  if (profile?.role === "admin") redirect("/admin");
  if (profile?.role !== "staff" || profile.staff_approval_status !== "approved" || !profile.staff_roles?.includes("exam_manager")) redirect("/staff");
  const admin = createAdminSupabaseClient();
  const { data: courses } = await admin.from("courses").select("id,title,status").order("title");
  return <main className="dashboard-page">
    <header className="dashboard-topbar"><Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="dashboard-top-actions"><Link href="/staff">Staff home</Link><LogoutButton /></div></header>
    <section className="dashboard-panel"><p className="eyebrow">ASSESSMENT MANAGEMENT</p><h1>Exams & assignments</h1><p className="dashboard-intro">Create quizzes and assignments, publish assessments, review submissions and record marks.</p>
      <div style={{display:"grid",gap:12,marginTop:24}}>{(courses ?? []).map((course) => <article key={course.id} className="dashboard-empty" style={{marginTop:0}}><p className="eyebrow">{course.status.toUpperCase()}</p><h2>{course.title}</h2><Link className="text-link" href={"/admin/courses/"+course.id+"/assessments"}>Manage exams & assignments →</Link></article>)}{!courses?.length && <p>No courses available.</p>}</div>
    </section><footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
