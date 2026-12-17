import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { QuizForm, AssignmentForm } from "./assessment-player";

type Props={params:Promise<{courseId:string;assessmentId:string}>;searchParams:Promise<{submitted?:string;error?:string}>};

export default async function AssessmentDetailPage({params,searchParams}:Props) {
  const {courseId,assessmentId}=await params;
  const query=await searchParams;
  const supabase=await createClient();
  const {data:claims}=await supabase.auth.getClaims();
  const userId=claims?.claims?.sub;
  if(!userId) redirect("/login");
  const [{data:enrollment},{data:course},{data:assessment}]=await Promise.all([
    supabase.from("enrollments").select("id").eq("student_id",userId).eq("course_id",courseId).in("status",["active","completed"]).maybeSingle(),
    supabase.from("courses").select("id,title").eq("id",courseId).eq("status","published").maybeSingle(),
    supabase.from("assessments").select("id,title,kind,instructions,status,total_marks,due_at").eq("id",assessmentId).eq("course_id",courseId).maybeSingle(),
  ]);
  if(!enrollment||!course||!assessment) notFound();
  const admin=createAdminSupabaseClient();
  const [{data:attempt},{data:submission}]=await Promise.all([
    admin.from("assessment_attempts").select("id,score,max_score,submitted_at").eq("assessment_id",assessmentId).eq("student_id",userId).order("submitted_at",{ascending:false}).limit(1).maybeSingle(),
    admin.from("assignment_submissions").select("id,status,score,feedback,submitted_at").eq("assessment_id",assessmentId).eq("student_id",userId).maybeSingle(),
  ]);
  const expired=!!assessment.due_at && new Date(assessment.due_at)<new Date();
  const canSubmit=assessment.status==="published"&&!expired;
  let questions: any[]=[];
  if(assessment.kind==="quiz"&&(!attempt || (attempt.max_score > 0 && attempt.score / attempt.max_score < 0.6))&&canSubmit) {
    const {data}=await supabase.from("assessment_questions").select("id,prompt,marks,sort_order").eq("assessment_id",assessmentId).order("sort_order");
    const questionIds=(data??[]).map((q)=>q.id);
    const {data:options}=questionIds.length?await supabase.from("assessment_options").select("id,question_id,label,sort_order").in("question_id",questionIds).order("sort_order"):{data:[]};
    questions=(data??[]).map((q)=>({...q,assessment_options:(options??[]).filter((option)=>option.question_id===q.id)}));
  }
  return <main className="dashboard-page">
    <header className="dashboard-topbar"><Link className="brand" href="/dashboard"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><Link href={`/dashboard/courses/${courseId}`}>Course</Link></div></header>
    <section className="dashboard-panel">
      <Link className="text-link" href={`/dashboard/courses/${courseId}/assessments`}>← Back to assessments</Link>
      <p className="eyebrow" style={{marginTop:26}}>{assessment.kind==="quiz"?"QUIZ / EXAM":"ASSIGNMENT"} · {assessment.total_marks} MARKS</p>
      <h1>{assessment.title}</h1>
      {assessment.instructions?<p className="dashboard-intro" style={{whiteSpace:"pre-wrap"}}>{assessment.instructions}</p>:null}
      {assessment.due_at?<p style={{color:"#66736a",marginTop:12}}>Due: {new Date(assessment.due_at).toLocaleString("en-GB")}</p>:null}
      {query.error==="attempted"?<p className="admin-error">You have already submitted this quiz.</p>:null}
      {query.error==="already"?<p className="admin-error">An assignment submission already exists for this assessment.</p>:null}
      {query.error==="invalid"?<p className="admin-error">Add your written answer or a valid work link before submitting.</p>:null}
      {query.error==="submit"?<p className="admin-error">Could not submit your quiz. Please contact your instructor.</p>:null}
      {query.submitted==="1"?<p className="admin-notice">Your submission has been saved successfully.</p>:null}
      {assessment.kind==="quiz" ? attempt && attempt.max_score > 0 && attempt.score / attempt.max_score >= 0.6 ? <div className="dashboard-empty" style={{marginTop:24}}><h2>Quiz submitted</h2><p style={{marginTop:10}}>Your score</p><strong style={{fontSize:32,color:"#315d48"}}>{attempt.score} / {attempt.max_score}</strong><p style={{marginTop:8}}>Submitted {new Date(attempt.submitted_at).toLocaleString("en-GB")}</p></div>
        : canSubmit ? <QuizForm courseId={courseId} assessmentId={assessmentId} questions={questions}/> : <div className="dashboard-empty"><h2>This quiz is closed.</h2><p>New attempts are no longer accepted.</p></div>
      : submission ? <div className="dashboard-empty" style={{marginTop:24}}><h2>Assignment submitted</h2><p style={{marginTop:10}}>Status: {submission.status}</p>{submission.status==="reviewed"?<><strong style={{fontSize:28,color:"#315d48"}}>{submission.score} / {assessment.total_marks}</strong>{submission.feedback?<p style={{marginTop:12}}>Instructor feedback: {submission.feedback}</p>:null}</>:<p>Your instructor will review your work.</p>}</div>
      : canSubmit ? <AssignmentForm courseId={courseId} assessmentId={assessmentId}/> : <div className="dashboard-empty"><h2>Submission is closed.</h2><p>The assignment deadline has passed or the instructor has closed it.</p></div>}
    </section>
    <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
