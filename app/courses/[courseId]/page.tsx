import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ courseId: string }> };

export default async function PublicCourseDetailPage({ params }: PageProps) {
  const { courseId } = await params;
  const supabase = await createClient();
  const [{ data: course }, { data: authData }] = await Promise.all([
    supabase.from("courses").select("id,title,short_description,description")
      .eq("id", courseId).eq("status", "published").not("published_at", "is", null).maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  if (!course) notFound();

  const userId = authData?.claims?.sub;
  let enrollmentStatus: string | null = null;
  if (userId) {
    const admin = createAdminSupabaseClient();
    const { data: enrollment } = await admin.from("enrollments")
      .select("status").eq("student_id", userId).eq("course_id", courseId).maybeSingle();
    enrollmentStatus = enrollment?.status ?? null;
  }
  const isEnrolled = enrollmentStatus === "active" || enrollmentStatus === "completed";
  const isPending = enrollmentStatus === "pending";

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/" aria-label="TROVIO Academy home">
          <span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </Link>
        <div className="dashboard-top-actions">
          <Link href="/courses">All programmes</Link>
          {userId ? <Link href="/dashboard">My dashboard</Link> : <Link href="/login">Log in</Link>}
        </div>
      </header>
      <section className="dashboard-panel">
        <Link className="text-link" href="/courses">← Back to all programmes</Link>
        <div style={{ marginTop: 32, maxWidth: 820 }}>
          <p className="eyebrow">TROVIO ACADEMY PROGRAMME</p>
          <h1>{course.title}</h1>
          <p className="dashboard-intro" style={{ marginTop: 16 }}>{course.short_description || "A practical learning programme from TROVIO Academy."}</p>
          {course.description ? <section style={{ marginTop: 30 }}><p className="eyebrow">COURSE DESCRIPTION</p><p style={{ lineHeight: 1.85, whiteSpace: "pre-wrap", marginTop: 10 }}>{course.description}</p></section> : null}
          <div style={{ marginTop: 30 }}>
            {isEnrolled ? (
              <Link className="button button-green" href={`/dashboard/courses/${course.id}`}>Open your course ↗</Link>
            ) : isPending ? (
              <div className="dashboard-empty"><h2>Enrolment request under review</h2><p>Your request has been received. Course access will be available after admin approval.</p><p style={{ marginTop: 10, fontWeight: 700 }}>Status: Pending approval</p></div>
            ) : userId ? (
              <Link className="button button-green" href={`/enroll/${course.id}`}>Request enrolment ↗</Link>
            ) : (
              <Link className="button button-green" href={`/register?courseId=${course.id}`}>Create account & request enrolment ↗</Link>
            )}
          </div>
        </div>
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
