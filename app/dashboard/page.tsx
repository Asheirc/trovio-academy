import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "./logout-button";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("full_name,role").eq("id", userId).maybeSingle();
  if (profile?.role === "staff") redirect("/staff");
  if (!profile) return <main className="dashboard-page"><section className="dashboard-panel"><h1>Preparing your learning space.</h1><p>Your student profile is not ready yet. Please refresh in a moment.</p></section></main>;

  const now = new Date().toISOString();
  const [{ data: enrollments }, { data: announcements }, { data: reads }, { count: certificates }] = await Promise.all([
    supabase.from("enrollments").select("course_id,status,enrolled_at").eq("student_id",userId).in("status",["active","completed"]).order("enrolled_at",{ascending:false}),
    supabase.from("announcements").select("id").order("created_at",{ascending:false}).limit(100),
    supabase.from("announcement_reads").select("announcement_id").eq("student_id",userId),
    supabase.from("certificates").select("id",{count:"exact",head:true}).eq("student_id",userId)
  ]);
  const courseIds = [...new Set((enrollments ?? []).map(x => x.course_id))];
  const [courseResult, classResult, recordingResult, assessmentResult, lessonResult, submissionResult] = await Promise.all([
    courseIds.length ? supabase.from("courses").select("id,title,short_description,category,level").in("id",courseIds).eq("status","published") : Promise.resolve({data:[] as any[]}),
    courseIds.length ? supabase.from("live_classes").select("id,title,course_id,scheduled_at,duration_minutes,time_zone,status").in("course_id",courseIds).in("status",["scheduled","live"]).gte("scheduled_at",now).order("scheduled_at",{ascending:true}).limit(3) : Promise.resolve({data:[] as any[]}),
    courseIds.length ? supabase.from("live_classes").select("id,title,course_id,scheduled_at").in("course_id",courseIds).eq("recording_status","ready").order("scheduled_at",{ascending:false}).limit(3) : Promise.resolve({data:[] as any[]}),
    courseIds.length ? supabase.from("assessments").select("id,title,course_id,kind,due_at").in("course_id",courseIds).eq("status","published").order("due_at",{ascending:true}).limit(6) : Promise.resolve({data:[] as any[]}),
    courseIds.length ? supabase.from("lessons").select("id,course_id").in("course_id",courseIds) : Promise.resolve({data:[] as any[]}),
    supabase.from("assignment_submissions").select("assessment_id").eq("student_id",userId)
  ]);
  const courses = courseResult.data ?? [];
  const lessons = lessonResult.data ?? [];
  const lessonIds = lessons.map(x => x.id);
  const {data: progress} = lessonIds.length ? await supabase.from("lesson_progress").select("lesson_id,is_completed").eq("student_id",userId).in("lesson_id",lessonIds) : {data:[] as any[]};
  const completed = new Set((progress ?? []).filter(x => x.is_completed).map(x => x.lesson_id));
  const totalLessons = lessons.length;
  const percent = totalLessons ? Math.round(completed.size / totalLessons * 100) : 0;
  const readsSet = new Set((reads ?? []).map(x => x.announcement_id));
  const unread = (announcements ?? []).filter(x => !readsSet.has(x.id)).length;
  const submissions = new Set((submissionResult.data ?? []).map(x => x.assessment_id));
  const tasks = (assessmentResult.data ?? []).filter(x => x.kind !== "assignment" || !submissions.has(x.id));
  const courseName = (id:string) => courses.find(x => x.id === id)?.title ?? "Your course";

  return <main className="dashboard-page">
    <header className="dashboard-topbar"><Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="dashboard-top-actions"><Link href="/dashboard/notifications">Notifications{unread ? ` (${unread})` : ""}</Link><Link href="/dashboard/live-classes">Live classes</Link><Link href="/dashboard/recorded-classes">Recorded classes</Link><Link href="/dashboard/certificates">Certificates</Link><LogoutButton /></div></header>
    <section className="dashboard-panel">
      <p className="eyebrow">TROVIO ACADEMY · STUDENT SPACE</p><h1>Welcome{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}.</h1><p className="dashboard-intro">Everything you need to keep learning, all in one place.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:14,marginTop:28}}>
        <article className="dashboard-empty" style={{margin:0,padding:20}}><p className="eyebrow">MY COURSES</p><h2 style={{fontSize:30,margin:"8px 0"}}>{courses.length}</h2><p>Enrolled programmes</p></article>
        <article className="dashboard-empty" style={{margin:0,padding:20}}><p className="eyebrow">LESSONS DONE</p><h2 style={{fontSize:30,margin:"8px 0"}}>{completed.size}<small style={{fontSize:15}}> / {totalLessons}</small></h2><p>Completed lessons</p></article>
        <article className="dashboard-empty" style={{margin:0,padding:20}}><p className="eyebrow">OVERALL PROGRESS</p><h2 style={{fontSize:30,margin:"8px 0"}}>{percent}%</h2><div style={{height:7,background:"#e6ebe5",borderRadius:20,overflow:"hidden"}}><div style={{height:"100%",width:`${percent}%`,background:"#315d48"}}/></div></article>
        <article className="dashboard-empty" style={{margin:0,padding:20}}><p className="eyebrow">CERTIFICATES</p><h2 style={{fontSize:30,margin:"8px 0"}}>{certificates ?? 0}</h2><Link className="text-link" href="/dashboard/certificates">View certificates →</Link></article>
      </div>

      <div id="my-courses" style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginTop:36}}><div><p className="eyebrow">YOUR LEARNING</p><h2>My courses</h2></div><Link className="text-link" href="/dashboard/live-classes">Live classes →</Link></div>
      {courses.length ? <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(250px,1fr))",gap:16,marginTop:18}}>{courses.map(course => {
        const ids = lessons.filter(x => x.course_id === course.id).map(x => x.id);
        const done = ids.filter(id => completed.has(id)).length;
        const pct = ids.length ? Math.round(done / ids.length * 100) : 0;
        const status = enrollments?.find(x => x.course_id === course.id)?.status;
        return <article key={course.id} className="dashboard-empty" style={{margin:0,padding:22}}><p className="eyebrow">{course.category || "YOUR COURSE"} · {(course.level || "ALL LEVELS").toUpperCase()}</p><h2>{course.title}</h2><p>{course.short_description || "Your enrolled learning programme."}</p><div style={{display:"flex",justifyContent:"space-between",marginTop:16,fontSize:13,fontWeight:700}}><span>{done} of {ids.length} lessons</span><span>{pct}%</span></div><div style={{height:8,background:"#e6ebe5",borderRadius:20,overflow:"hidden",marginTop:8}}><div style={{height:"100%",width:`${pct}%`,background:"#315d48"}}/></div><p style={{color:"#315d48",fontWeight:700,marginTop:12}}>{status === "completed" ? "Course completed" : "Enrollment active"}</p><Link className="button button-green" style={{marginTop:8}} href={`/dashboard/courses/${course.id}`}>Continue learning →</Link></article>;
      })}</div> : <div className="dashboard-empty"><h2>Your learning space is ready.</h2><p>You haven’t enrolled in a published course yet.</p><Link className="button button-green" href="/#courses">Explore programmes ↗</Link></div>}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:22,marginTop:38}}>
        <section><p className="eyebrow">COMING UP</p><h2>Upcoming live classes</h2>{(classResult.data ?? []).length ? <div style={{display:"grid",gap:12,marginTop:16}}>{classResult.data!.map(item => <article key={item.id} className="dashboard-empty" style={{margin:0,padding:18}}><p className="eyebrow">{item.status === "live" ? "LIVE NOW" : "SCHEDULED"}</p><h3>{item.title}</h3><p>{courseName(item.course_id)}</p><p>{new Date(item.scheduled_at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:item.time_zone || "Asia/Dubai"})}</p><Link className="text-link" href="/dashboard/live-classes">Open classroom →</Link></article>)}</div> : <div className="dashboard-empty" style={{marginTop:16}}><p>No upcoming live classes scheduled.</p><Link className="text-link" href="/dashboard/live-classes">View live classes →</Link></div>}</section>
        <section><p className="eyebrow">ACTION REQUIRED</p><h2>Exams & assignments</h2>{tasks.length ? <div style={{display:"grid",gap:12,marginTop:16}}>{tasks.slice(0,4).map(item => <article key={item.id} className="dashboard-empty" style={{margin:0,padding:18}}><p className="eyebrow">{item.kind === "assignment" ? "ASSIGNMENT" : "ASSESSMENT"}</p><h3>{item.title}</h3><p>{courseName(item.course_id)}</p>{item.due_at ? <p>Due {new Date(item.due_at).toLocaleDateString("en-GB")}</p> : null}<Link className="text-link" href={`/dashboard/courses/${item.course_id}/assessments`}>Open assessment →</Link></article>)}</div> : <div className="dashboard-empty" style={{marginTop:16}}><p>No pending assessments are listed.</p></div>}</section>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:22,marginTop:32}}>
        <section><p className="eyebrow">REWATCH</p><h2>Recent recordings</h2>{(recordingResult.data ?? []).length ? <div style={{display:"grid",gap:10,marginTop:14}}>{recordingResult.data!.map(item => <article key={item.id} className="dashboard-empty" style={{margin:0,padding:16}}><h3>{item.title}</h3><p>{courseName(item.course_id)} · {new Date(item.scheduled_at).toLocaleDateString("en-GB")}</p><Link className="text-link" href={`/dashboard/recorded-classes/${item.id}`}>Watch replay →</Link></article>)}</div> : <div className="dashboard-empty" style={{marginTop:14}}><p>Completed class recordings will appear here.</p></div>}<Link className="text-link" href="/dashboard/recorded-classes">All recordings →</Link></section>
        <section><p className="eyebrow">STAY UPDATED</p><h2>Academy notifications</h2><div className="dashboard-empty" style={{marginTop:14}}><h3>{unread ? `${unread} unread updates` : "You’re all caught up"}</h3><p>Class schedules, assignments and important academy announcements.</p><Link className="text-link" href="/dashboard/notifications">Open notifications →</Link></div><p style={{marginTop:18}}><Link className="text-link" href="/dashboard/certificates">My certificates →</Link></p></section>
      </div>
    </section>
    <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
