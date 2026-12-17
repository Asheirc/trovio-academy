import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { enrolInCourse } from "./actions";

type Props = { params: Promise<{ courseId: string }>; searchParams: Promise<{ error?: string }> };

export const dynamic = "force-dynamic";

export default async function EnrolPage({ params, searchParams }: Props) {
  const { courseId } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) redirect(`/login?courseId=${courseId}`);

  const { data: course } = await supabase.from("courses")
    .select("id,title,short_description").eq("id", courseId)
    .eq("status", "published").not("published_at", "is", null).maybeSingle();
  if (!course) notFound();

  const { data: existing } = await supabase.from("enrollments")
    .select("id,status").eq("student_id", userId).eq("course_id", courseId)
    .in("status", ["active", "completed"]).maybeSingle();
  if (existing) redirect(`/dashboard/courses/${courseId}`);

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="dashboard-top-actions"><Link href="/courses">All programmes</Link><Link href="/dashboard">Dashboard</Link></div>
      </header>
      <section className="dashboard-panel" style={{ maxWidth: 760, margin: "40px auto" }}>
        <p className="eyebrow">CONFIRM YOUR ENROLMENT</p>
        <h1>{course.title}</h1>
        <p className="dashboard-intro">{course.short_description || "Your learning programme is ready."}</p>
        {error === "failed" ? <p className="auth-message auth-error" style={{ marginTop: 20 }}>We couldn’t complete your enrolment. Please try again.</p> : null}
        <div className="dashboard-empty" style={{ marginTop: 28 }}>
          <h2>Ready to join this programme?</h2>
          <p>Confirm below to activate your student access. You’ll then be taken directly to the course learning room.</p>
          <form action={enrolInCourse} style={{ marginTop: 20 }}>
            <input type="hidden" name="course_id" value={courseId} />
            <button className="button button-green" type="submit">Confirm enrolment ↗</button>
          </form>
        </div>
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
