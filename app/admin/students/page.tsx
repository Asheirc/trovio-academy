import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../dashboard/logout-button";
import { createEnrollment } from "./actions";

type Props = { searchParams: Promise<{ created?: string; error?: string }> };

export default async function AdminStudentsPage({ searchParams }: Props) {
  const session = await createClient();
  const { data: claims } = await session.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await session.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const admin = createAdminSupabaseClient();
  const [{ data: students }, { data: courses }, { data: enrollments }, params] = await Promise.all([
    admin.from("profiles").select("id,full_name,created_at").eq("role", "student").order("created_at", { ascending: false }),
    admin.from("courses").select("id,title,status").order("title"),
    admin.from("enrollments").select("id,student_id,course_id,status,enrolled_at").order("enrolled_at", { ascending: false }),
    searchParams,
  ]);
  const studentMap = new Map((students ?? []).map((student) => [student.id, student]));
  const courseMap = new Map((courses ?? []).map((course) => [course.id, course]));
  const activeCourses = (courses ?? []).filter((course) => course.status === "published");

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/live-classes">Live classes</Link><Link href="/dashboard">Student view</Link><LogoutButton /></div>
      </header>
      <section className="admin-content">
        <div className="admin-heading"><div><span className="admin-kicker">ACADEMY MANAGEMENT</span><h1>Students & Enrollments</h1><p>View registered students and grant access to published programmes.</p></div></div>
        {params.created === "1" && <p className="admin-notice">Student enrolled successfully. Course access is now active.</p>}
        {params.error === "exists" && <p className="admin-error">This student is already enrolled in that course.</p>}
        {params.error === "required" && <p className="admin-error">Please select both a student and a course.</p>}
        {params.error === "save" && <p className="admin-error">Could not create the enrollment. Please try again.</p>}
        <div className="admin-stats">
          <div><span>Registered students</span><strong>{students?.length ?? 0}</strong></div>
          <div><span>Active enrollments</span><strong>{enrollments?.filter((item) => item.status === "active").length ?? 0}</strong></div>
          <div><span>Published courses</span><strong>{activeCourses.length}</strong></div>
        </div>
        <section className="admin-card admin-new-course">
          <div className="admin-list-heading"><h2>Enroll a student</h2></div>
          {students?.length && activeCourses.length ? (
            <form action={createEnrollment}>
              <div className="admin-form-grid">
                <label className="admin-field">Student<select name="student_id" required defaultValue=""><option value="" disabled>Select a student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.full_name || "Student"} · {student.id.slice(0, 8)}</option>)}</select></label>
                <label className="admin-field">Published course<select name="course_id" required defaultValue=""><option value="" disabled>Select a course</option>{activeCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
              </div>
              <div className="admin-form-footer"><p>Enrollment activates immediately and grants access to eligible live classes and replays.</p><button className="button button-green" type="submit">Activate enrollment ↗</button></div>
            </form>
          ) : <div className="admin-empty"><h3>{!students?.length ? "No student accounts found" : "No published courses available"}</h3><p>{!students?.length ? "New registrations will appear here once their student profile is created." : "Publish a course before enrolling students."}</p></div>}
        </section>
        <section className="admin-card live-list-card">
          <div className="admin-list-heading"><h2>All enrollments</h2><span>{enrollments?.length ?? 0} records</span></div>
          {!enrollments?.length ? <div className="admin-empty"><h3>No enrollments yet</h3><p>Student course access will appear here.</p></div> :
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Course</th><th>Status</th><th>Enrolled</th></tr></thead><tbody>
              {enrollments.map((item) => { const student = studentMap.get(item.student_id); const course = courseMap.get(item.course_id); return <tr key={item.id}><td><strong>{student?.full_name || "Student"}</strong><small>{item.student_id.slice(0, 8)}</small></td><td>{course?.title || "Course unavailable"}</td><td><span className={`admin-status ${item.status === "active" ? "status-published" : "status-draft"}`}>{item.status}</span></td><td>{new Date(item.enrolled_at).toLocaleDateString("en-GB")}</td></tr>; })}
            </tbody></table></div>}
        </section>
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
