import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function StudentCertificatesPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: certificates } = await supabase.from("certificates")
    .select("id,certificate_number,issued_at,course_id,assessment_id")
    .eq("student_id", userId)
    .order("issued_at", { ascending: false });
  const courseIds = [...new Set((certificates ?? []).map((item) => item.course_id))];
  const { data: courses } = courseIds.length ? await supabase.from("courses").select("id,title").in("id", courseIds) : { data: [] };
  const assessmentIds = [...new Set((certificates ?? []).map((item) => item.assessment_id).filter(Boolean))];
  const { data: assessments } = assessmentIds.length ? await supabase.from("assessments").select("id,title").in("id", assessmentIds) : { data: [] };
  const titleById = new Map((courses ?? []).map((course) => [course.id, course.title]));
  const assessmentTitleById = new Map((assessments ?? []).map((assessment) => [assessment.id, assessment.title]));

  return <main className="dashboard-page">
    <header className="dashboard-topbar"><Link className="brand" href="/dashboard"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link><div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><Link href="/dashboard/live-classes">Live classes</Link></div></header>
    <section className="dashboard-panel">
      <Link className="text-link" href="/dashboard">← Back to dashboard</Link>
      <p className="eyebrow" style={{ marginTop: 28 }}>YOUR ACHIEVEMENTS</p><h1>My certificates</h1><p className="dashboard-intro">Your verified TROVIO Academy course and assessment achievements.</p>
      {certificates?.length ? <div style={{ display: "grid", gap: 14, marginTop: 30 }}>{certificates.map((cert) => <article key={cert.id} className="dashboard-empty" style={{ marginTop: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, flexWrap: "wrap" }}><div><p className="eyebrow">CERTIFICATE ISSUED</p><h2>{cert.assessment_id ? assessmentTitleById.get(cert.assessment_id) || "Assessment" : titleById.get(cert.course_id) || "Course completion"}</h2><p>{cert.certificate_number} · {new Date(cert.issued_at).toLocaleDateString("en-GB")}</p></div><Link className="button button-primary" href={`/dashboard/certificates/${cert.id}`}>View & download →</Link></article>)}</div> : <div className="dashboard-empty" style={{ marginTop: 28 }}><span className="dashboard-empty-icon">✳</span><h2>Your certificates will appear here.</h2><p>Complete all lessons and pass the published quizzes to become eligible for a course certificate.</p><Link className="button button-primary" href="/dashboard">Continue learning →</Link></div>}
    </section><footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
