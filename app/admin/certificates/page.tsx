import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { issueCertificate } from "./actions";
import LogoutButton from "../../dashboard/logout-button";

type Props = { searchParams: Promise<{ issued?: string; error?: string }> };

export default async function AdminCertificatesPage({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const admin = createAdminSupabaseClient();
  const [{ data: enrollments }, params] = await Promise.all([
    admin.from("enrollments").select("id,student_id,course_id,status,enrolled_at,profiles(full_name),courses(title)")
      .in("status", ["active", "completed"]).order("enrolled_at", { ascending: false }).limit(200),
    searchParams,
  ]);
  const rows = enrollments ?? [];
  const courseIds = [...new Set(rows.map((row) => row.course_id))];
  const studentIds = [...new Set(rows.map((row) => row.student_id))];
  const [{ data: lessons }, { data: quizzes }, { data: certificates }] = await Promise.all([
    courseIds.length ? admin.from("lessons").select("id,course_id").in("course_id", courseIds) : Promise.resolve({ data: [] }),
    courseIds.length ? admin.from("assessments").select("id,course_id,total_marks").in("course_id", courseIds).eq("kind", "quiz").eq("status", "published") : Promise.resolve({ data: [] }),
    admin.from("certificates").select("id,enrollment_id,certificate_number,issued_at").in("enrollment_id", rows.map((row) => row.id)),
  ]);
  const lessonIds = (lessons ?? []).map((lesson) => lesson.id);
  const quizIds = (quizzes ?? []).map((quiz) => quiz.id);
  const [{ data: progress }, { data: attempts }] = await Promise.all([
    lessonIds.length && studentIds.length ? admin.from("lesson_progress").select("student_id,lesson_id,is_completed").in("student_id", studentIds).in("lesson_id", lessonIds) : Promise.resolve({ data: [] }),
    quizIds.length && studentIds.length ? admin.from("assessment_attempts").select("student_id,assessment_id,score,max_score,status").in("student_id", studentIds).in("assessment_id", quizIds).eq("status", "submitted") : Promise.resolve({ data: [] }),
  ]);

  const certByEnrollment = new Map((certificates ?? []).map((cert) => [cert.enrollment_id, cert]));
  const eligibleRows = rows.map((row) => {
    const courseLessons = (lessons ?? []).filter((lesson) => lesson.course_id === row.course_id);
    const completedIds = new Set((progress ?? []).filter((item) => item.student_id === row.student_id && item.is_completed && courseLessons.some((lesson) => lesson.id === item.lesson_id)).map((item) => item.lesson_id));
    const courseQuizzes = (quizzes ?? []).filter((quiz) => quiz.course_id === row.course_id);
    const lessonsDone = courseLessons.length > 0 && completedIds.size === courseLessons.length;
    const quizzesPassed = courseQuizzes.every((quiz) => (attempts ?? []).some((attempt) => attempt.student_id === row.student_id && attempt.assessment_id === quiz.id && attempt.max_score > 0 && attempt.score / attempt.max_score >= 0.6));
    return { ...row, lessonsDone, quizzesPassed, certificate: certByEnrollment.get(row.id) };
  });

  const errorMessages: Record<string, string> = {
    missing: "Choose an enrollment first.", enrollment: "The enrollment could not be found.",
    "no-lessons": "This course has no lessons yet.", lessons: "The student must complete every course lesson first.",
    quiz: "The student must score at least 60% in every published quiz.", save: "Certificate could not be issued. Please try again.",
  };

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/admin"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/students">Students</Link><Link href="/dashboard">Student view</Link><LogoutButton /></div>
      </header>
      <section className="admin-content">
        <div className="admin-heading"><div><span className="admin-kicker">STUDENT ACHIEVEMENTS</span><h1>Certificates</h1><p>Review completion and issue verified course certificates.</p></div></div>
        {params.issued === "1" && <p className="admin-notice">Certificate issued successfully.</p>}
        {params.issued === "existing" && <p className="admin-notice">A certificate already exists for this enrollment.</p>}
        {params.error && <p className="admin-error">{errorMessages[params.error] || "Something went wrong."}</p>}
        <section className="admin-card">
          <div className="admin-list-heading"><h2>Enrolled students</h2><span>{eligibleRows.length} records</span></div>
          {!eligibleRows.length ? <div className="admin-empty"><span>✳</span><h3>No enrollments yet</h3><p>Student enrollments will appear here when they join a course.</p></div> : (
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Course</th><th>Lessons</th><th>Quizzes</th><th>Certificate</th></tr></thead><tbody>
              {eligibleRows.map((row) => {
                const student = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
                const ready = row.lessonsDone && row.quizzesPassed;
                return <tr key={row.id}>
                  <td><strong>{student?.full_name || "Student"}</strong><small>{row.status}</small></td>
                  <td><strong>{course?.title || "Course"}</strong></td>
                  <td><span className={row.lessonsDone ? "admin-status status-published" : "admin-status status-draft"}>{row.lessonsDone ? "Completed" : "Pending"}</span></td>
                  <td><span className={row.quizzesPassed ? "admin-status status-published" : "admin-status status-draft"}>{row.quizzesPassed ? "Passed" : "Pending"}</span></td>
                  <td>{row.certificate ? <Link className="text-link" href={`/verify/${row.certificate.certificate_number}`}>{row.certificate.certificate_number} ↗</Link> : <form action={issueCertificate}><input type="hidden" name="enrollment_id" value={row.id}/><button className="button button-green" type="submit" disabled={!ready}>Issue certificate</button></form>}</td>
                </tr>;
              })}
            </tbody></table></div>
          )}
        </section>
        <p style={{ color: "#69766f", fontSize: 11, lineHeight: 1.7, marginTop: 18 }}>Eligibility: all course lessons completed and at least 60% in every published quiz. If a course has no published quizzes, lesson completion is sufficient.</p>
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
