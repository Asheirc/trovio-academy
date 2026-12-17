import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ courseId: string }> };

export default async function StudentAssessmentsPage({ params }: Props) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: enrollment }, { data: course }] = await Promise.all([
    supabase.from("enrollments").select("id").eq("student_id",userId).eq("course_id",courseId).in("status",["active","completed"]).maybeSingle(),
    supabase.from("courses").select("id,title").eq("id",courseId).eq("status","published").maybeSingle(),
  ]);
  if (!enrollment || !course) notFound();
  const [{ data: assessments }, { data: attempts }, { data: submissions }] = await Promise.all([
    supabase.from("assessments").select("id,title,kind,instructions,status,total_marks,due_at,created_at").eq("course_id",courseId).in("status",["published","closed"]).order("created_at",{ascending:false}),
    supabase.from("assessment_attempts").select("id,assessment_id,score,max_score,submitted_at").eq("student_id",userId),
    supabase.from("assignment_submissions").select("id,assessment_id,status,score,feedback,submitted_at").eq("student_id",userId),
  ]);
  const attemptMap = new Map((attempts??[]).map((item)=>[item.assessment_id,item]));
  const submissionMap = new Map((submissions??[]).map((item)=>[item.assessment_id,item]));
  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar"><Link className="brand" href="/dashboard"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><Link href={`/dashboard/courses/${courseId}`}>Course</Link></div></header>
      <section className="dashboard-panel">
        <Link className="text-link" href={`/dashboard/courses/${courseId}`}>← Back to course</Link>
        <p className="eyebrow" style={{marginTop:26}}>TEST YOUR LEARNING</p><h1>{course.title}</h1><p className="dashboard-intro">Quizzes, exams and assignments for this course.</p>
        <div style={{display:"grid",gap:16,marginTop:28}}>
          {!assessments?.length ? <div className="dashboard-empty"><h2>No assessments available yet.</h2><p>Your instructor will publish quizzes and assignments here.</p></div> : assessments.map((assessment)=>{
            const attempt=attemptMap.get(assessment.id), submission=submissionMap.get(assessment.id);
            const done=assessment.kind==="quiz" ? !!attempt : !!submission;
            const expired=!!assessment.due_at && new Date(assessment.due_at)<new Date();
            return <article key={assessment.id} className="dashboard-empty" style={{textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",gap:18,flexWrap:"wrap"}}>
              <div style={{flex:1,minWidth:220}}><p className="eyebrow">{assessment.kind==="quiz"?"QUIZ / EXAM":"ASSIGNMENT"} · {assessment.total_marks} MARKS</p><h2 style={{marginTop:7}}>{assessment.title}</h2>{assessment.instructions?<p style={{marginTop:8,lineHeight:1.6}}>{assessment.instructions}</p>:null}<p style={{color:"#66736a",fontSize:13,marginTop:8}}>{assessment.due_at? `Due ${new Date(assessment.due_at).toLocaleString("en-GB")}`:"No due date"} · {assessment.status==="closed"?"Closed":expired?"Deadline passed":done?"Submitted":"Available"}</p>{attempt?<strong style={{display:"block",marginTop:8}}>Your score: {attempt.score}/{attempt.max_score}</strong>:null}{submission?.status==="reviewed"?<strong style={{display:"block",marginTop:8}}>Reviewed: {submission.score??0}/{assessment.total_marks}{submission.feedback? ` · ${submission.feedback}`:""}</strong>:null}</div>
              <Link className="button button-primary" href={`/dashboard/courses/${courseId}/assessments/${assessment.id}`}>{done?"View result":assessment.status==="closed"||expired?"View details":assessment.kind==="quiz"?"Start quiz":"Submit assignment"} →</Link>
            </article>;
          })}
        </div>
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
