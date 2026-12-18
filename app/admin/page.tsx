import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "../dashboard/logout-button";

type Props = { searchParams: Promise<{ created?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") {
    return (
      <main className="admin-shell">
        <section className="admin-card admin-denied">
          <span className="admin-kicker">TROVIO ACADEMY</span>
          <h1>Admin access required</h1>
          <p>This area is only available to authorised academy administrators.</p>
          <Link className="button button-green" href="/dashboard">Back to student dashboard <span>↗</span></Link>
        </section>
      </main>
    );
  }

  const [{ data: courses }, params] = await Promise.all([
    supabase.from("courses").select("id,title,slug,status,price_inr,price_aed,created_at").order("created_at", { ascending: false }),
    searchParams,
  ]);

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin/announcements">Announcements</Link><Link href="/admin/students">Students</Link><Link href="/admin/staff">People Ops</Link><Link href="/admin/certificates">Certificates</Link><Link href="/admin/live-classes">Live classes</Link><Link href="/dashboard">Student view</Link><LogoutButton /></div>
      </header>
      <section className="admin-content">
        <div className="admin-heading">
          <div><span className="admin-kicker">ACADEMY MANAGEMENT</span><h1>Course management</h1><p>Create programmes and manage what students can access.</p></div>
          <Link className="button button-green" href="/admin/courses/new">Create course <span>＋</span></Link>
        </div>
        {params.created === "1" && <p className="admin-notice">Course saved successfully.</p>}
        <div className="admin-stats">
          <div><span>Total courses</span><strong>{courses?.length ?? 0}</strong></div>
          <div><span>Published</span><strong>{courses?.filter((course) => course.status === "published").length ?? 0}</strong></div>
          <div><span>Drafts</span><strong>{courses?.filter((course) => course.status === "draft").length ?? 0}</strong></div>
        </div>
        <section className="admin-card">
          <div className="admin-list-heading"><h2>All courses</h2><span>{courses?.length ?? 0} programmes</span></div>
          {!courses?.length ? (
            <div className="admin-empty"><span>✳</span><h3>No courses created yet</h3><p>Create your first programme to begin building the academy catalogue.</p><Link className="text-link" href="/admin/courses/new">Create your first course →</Link></div>
          ) : (
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Course</th><th>Status</th><th>India</th><th>UAE</th><th>Created</th><th>Content</th></tr></thead><tbody>
              {courses.map((course) => <tr key={course.id}><td><strong>{course.title}</strong><small>/{course.slug}</small></td><td><span className={`admin-status status-${course.status}`}>{course.status}</span></td><td>₹{course.price_inr}</td><td>AED {course.price_aed}</td><td>{new Date(course.created_at).toLocaleDateString("en-GB")}</td><td><Link className="text-link" href={`/admin/courses/${course.id}`}>Build course ↗</Link></td></tr>)}
            </tbody></table></div>
          )}
        </section>
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
