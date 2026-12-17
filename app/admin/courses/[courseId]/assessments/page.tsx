import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../../../dashboard/logout-button";
import AssessmentCreator from "./assessment-creator";
import { closeAssessment, publishAssessment, reviewAssignment } from "./actions";

type Props = { params: Promise<{ courseId: string }>; searchParams: Promise<{ error?: string; saved?: string }> };

export default async function AdminAssessmentsPage({ params, searchParams }: Props) {
  const { courseId } = await params;
  const query = await searchParams;
  const session = await createClient();
  const { data: claims } = await session.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await session.from("profiles").select("role").eq("id",userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");
  const admin = createAdminSupabaseClient();
  const [{ data: course }, { data: assessments }, { data: attempts }, { data: submissions }] = await Promise.all([
    admin.from("courses").select("id,title").eq("id",courseId).maybeSingle(),
    admin.from("assessments").select("id,title,kind,status,total_marks,due_at,created_at").eq("course_id",courseId).order("created_at",{ascending:false}),
    admin.from("assessment_attempts").select("id,assessment_id,student_id,score,max_score,submitted_at").order("submitted_at",{ascending:false}),
    admin.from("assignment_submissions").select("id,assessment_id,student_id,submission_text,submission_url,status,score,feedback,submitted_at").order("submitted_at",{ascending:false}),
  ]);
  if (!course) redirect("/admin");
  const assessmentMap = new Map((assessments??[]).map((item)=>[item.id,item]));
  const errors: Record<string,string> = {
    invalid:"Please check the assessment details.", save:"Could not save the assessment. Try again.",
    questions:"Add at least one complete question with four options and a correct answer.",
    missing:"Assessment not found.", review:"Please enter a valid mark within the assignment's maximum marks.",
  };
  const notices: Record<string,string> = { created:"Assessment created as a draft.",published:"Assessment published for enrolled students.",closed:"Assessment closed.",reviewed:"Assignment reviewed and marks saved." };
  return (
    <main className="admin-shell">
      <header className="admin-topbar"><Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/students">Students</Link><Link href="/admin/live-classes">Live classes</Link><LogoutButton/></div></header>
      <section className="admin-content">
        <Link className="admin-back" href={`/admin/courses/${courseId}`}>← Back to course builder</Link>
        <div className="admin-heading" style={{marginTop:22}}><div><span className="admin-kicker">ASSESSMENTS · COURSE MANAGEMENT</span><h1>{course.title}</h1><p>Create quizzes and assignments, publish them, and review student results.</p></div><Link className="button button-primary" href={`/dashboard/courses/${courseId}/assessments`}>Student view ↗</Link></div>
        {query.error && <p className="admin-error">{errors[query.error] || "Something went wrong."}</p>}
        {query.saved && <p className="admin-notice">{notices[query.saved] || "Saved."}</p>}
        <section className="admin-card admin-new-course"><div className="admin-list-heading"><h2>Create assessment</h2></div><AssessmentCreator courseId={courseId}/></section>
        <section className="admin-card live-list-card" style={{marginTop:24}}>
          <div className="admin-list-heading"><h2>Assessments & results</h2><span>{assessments?.length??0} total</span></div>
          {!assessments?.length ? <div className="admin-empty"><h3>No assessments yet</h3><p>Create your first quiz or assignment above.</p></div> :
          <div style={{display:"grid",gap:18}}>
            {(assessments??[]).map((assessment)=>{
              const quizAttempts=(attempts??[]).filter((item)=>item.assessment_id===assessment.id);
              const assignmentRows=(submissions??[]).filter((item)=>item.assessment_id===assessment.id);
              return <article key={assessment.id} style={{border:"1px solid var(--line)",borderRadius:12,padding:18}}>
                <div className="admin-list-heading"><div><span className="admin-kicker">{assessment.kind.toUpperCase()} · {assessment.total_marks} MARKS</span><h3 style={{marginTop:6}}>{assessment.title}</h3><p style={{marginTop:6,color:"var(--muted)",fontSize:13}}>{assessment.due_at ? `Due ${new Date(assessment.due_at).toLocaleString("en-GB")}` : "No due date"} · {assessment.kind==="quiz" ? `${quizAttempts.length} attempts` : `${assignmentRows.length} submissions`}</p></div><span className={`admin-status status-${assessment.status}`}>{assessment.status}</span></div>
                <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:14}}>
                  {assessment.status==="draft" ? <form action={publishAssessment}><input type="hidden" name="course_id" value={courseId}/><input type="hidden" name="assessment_id" value={assessment.id}/><button className="button button-green" type="submit">Publish</button></form> : null}
                  {assessment.status==="published" ? <form action={closeAssessment}><input type="hidden" name="course_id" value={courseId}/><input type="hidden" name="assessment_id" value={assessment.id}/><button className="button button-primary" type="submit">Close assessment</button></form> : null}
                </div>
                {assessment.kind==="quiz" && quizAttempts.length ? <div className="admin-table-wrap" style={{marginTop:16}}><table className="admin-table"><thead><tr><th>Student ID</th><th>Score</th><th>Submitted</th></tr></thead><tbody>{quizAttempts.map((attempt)=><tr key={attempt.id}><td>{attempt.student_id.slice(0,8)}</td><td><strong>{attempt.score}/{attempt.max_score}</strong></td><td>{new Date(attempt.submitted_at).toLocaleString("en-GB")}</td></tr>)}</tbody></table></div> : null}
                {assessment.kind==="assignment" && assignmentRows.length ? <div className="admin-table-wrap" style={{marginTop:16}}><table className="admin-table"><thead><tr><th>Student</th><th>Submission</th><th>Review / marks</th></tr></thead><tbody>{assignmentRows.map((submission)=><tr key={submission.id}><td>{submission.student_id.slice(0,8)}<small>{new Date(submission.submitted_at).toLocaleString("en-GB")}</small></td><td>{submission.submission_text ? <small>{submission.submission_text.slice(0,180)}</small>:null}{submission.submission_url ? <a className="text-link" href={submission.submission_url} target="_blank" rel="noreferrer">Open work ↗</a>:null}</td><td>{submission.status==="reviewed" ? <strong>{submission.score}/{assessment.total_marks}</strong> : <form action={reviewAssignment} style={{display:"grid",gap:8,minWidth:170}}><input type="hidden" name="course_id" value={courseId}/><input type="hidden" name="submission_id" value={submission.id}/><input type="number" name="score" min="0" max={assessment.total_marks} required placeholder={`Marks / ${assessment.total_marks}`}/><input name="feedback" placeholder="Feedback (optional)"/><button className="button button-green" type="submit">Save review</button></form>}</td></tr>)}</tbody></table></div> : null}
              </article>;
            })}
          </div>}
        </section>
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
