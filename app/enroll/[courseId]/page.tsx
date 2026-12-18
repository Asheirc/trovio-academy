import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { enrolInCourse } from "./actions";

type Props = { params: Promise<{ courseId: string }>; searchParams: Promise<{ error?: string; pending?: string }> };

export const dynamic = "force-dynamic";

export default async function EnrolPage({ params, searchParams }: Props) {
  const { courseId } = await params;
  const { error, pending } = await searchParams;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) redirect(`/login?courseId=${courseId}`);

  const { data: course } = await supabase.from("courses")
    .select("id,title,short_description,price_inr,compare_at_price_inr").eq("id", courseId)
    .eq("status", "published").not("published_at", "is", null).maybeSingle();
  if (!course) notFound();

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin.from("enrollments")
    .select("id,status").eq("student_id", userId).eq("course_id", courseId).maybeSingle();
  if (existing?.status === "active" || existing?.status === "completed") redirect(`/dashboard/courses/${courseId}`);
  const isPending = pending === "1" || existing?.status === "pending";

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="dashboard-top-actions"><Link href="/courses">All programmes</Link><Link href="/dashboard">Dashboard</Link></div>
      </header>
      <section className="dashboard-panel" style={{ maxWidth: 760, margin: "40px auto" }}>
        <p className="eyebrow">COURSE ENROLMENT</p>
        <h1>{course.title}</h1>
        <p className="dashboard-intro">{course.short_description || "A practical learning programme from TROVIO Academy."}</p>
        <div className="dashboard-empty" style={{ marginTop: 22, padding: 22 }}>
          <p className="eyebrow">COURSE FEE</p>
          {course.compare_at_price_inr > course.price_inr ? (
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
              <strong style={{ fontSize: 32, color: "var(--green, #24734b)" }}>₹{course.price_inr.toLocaleString("en-IN")}</strong>
              <span style={{ textDecoration: "line-through", opacity: 0.65 }}>₹{course.compare_at_price_inr.toLocaleString("en-IN")}</span>
              <span className="eyebrow" style={{ color: "var(--green, #24734b)" }}>50% OFF</span>
            </div>
          ) : <strong style={{ fontSize: 32 }}>₹{course.price_inr.toLocaleString("en-IN")}</strong>}
          <p style={{ marginTop: 8 }}>30 days · 1 hour per day · 30 live learning hours</p>
        </div>
        {error === "failed" ? <p className="auth-message auth-error" style={{ marginTop: 20 }}>We couldn’t submit your request. Please try again.</p> : null}
        {isPending ? (
          <div className="dashboard-empty" style={{ marginTop: 28 }}>
            <h2>Enrolment request submitted</h2>
            <p>Your request is waiting for admin approval. Course lessons and learning materials will open only after your request is approved.</p>
            <p style={{ marginTop: 12, fontWeight: 700 }}>Status: Pending approval</p>
            <Link className="button button-dark" href="/dashboard" style={{ marginTop: 18 }}>Go to dashboard</Link>
          </div>
        ) : (
          <div className="dashboard-empty" style={{ marginTop: 28 }}>
            <h2>Request access to this programme</h2>
            <p>Submit your enrolment request. The TROVIO Academy admin team will review and approve it before course access is activated.</p>
            <form action={enrolInCourse} style={{ marginTop: 20, display: "grid", gap: 14, textAlign: "left" }}>
              <input type="hidden" name="course_id" value={courseId} />
              <label style={{ display: "grid", gap: 6 }}>Student name
                <input name="student_name" type="text" required minLength={2} maxLength={120} autoComplete="name" placeholder="Enter your full name" />
              </label>
              <label style={{ display: "grid", gap: 6 }}>Contact number
                <input name="student_phone" type="tel" required minLength={7} maxLength={24} autoComplete="tel" placeholder="Enter your contact number" />
              </label>
              <label style={{ display: "grid", gap: 6 }}>Email address
                <input name="student_email" type="email" required maxLength={254} autoComplete="email" defaultValue={String(authData?.claims?.email || "")} placeholder="Enter your email address" />
              </label>
              <button className="button button-green" type="submit">Submit enrolment request ↗</button>
            </form>
          </div>
        )}
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
