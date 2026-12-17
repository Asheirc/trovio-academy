import Link from "next/link";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export default async function VerifyCertificatePage({ params }: { params: Promise<{ certificateNumber: string }> }) {
  const { certificateNumber } = await params;
  const admin = createAdminSupabaseClient();
  const { data: certificate } = await admin.from("certificates")
    .select("certificate_number,issued_at,student_id,course_id,assessment_id")
    .eq("certificate_number", decodeURIComponent(certificateNumber))
    .maybeSingle();

  if (!certificate) return <main className="dashboard-page"><section className="dashboard-panel" style={{ maxWidth: 720, margin: "10vh auto" }}><p className="eyebrow">TROVIO ACADEMY · VERIFICATION</p><h1>Certificate not found</h1><p className="dashboard-intro">We could not verify a certificate with this number. Please check the certificate ID and try again.</p><Link className="button button-primary" href="/">Back to TROVIO Academy</Link></section></main>;

  const [{ data: student }, { data: course }, { data: assessment }] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", certificate.student_id).maybeSingle(),
    admin.from("courses").select("title").eq("id", certificate.course_id).maybeSingle(),
    certificate.assessment_id ? admin.from("assessments").select("title").eq("id", certificate.assessment_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return <main className="dashboard-page"><section className="dashboard-panel" style={{ maxWidth: 760, margin: "8vh auto" }}>
    <p className="eyebrow">TROVIO ACADEMY · OFFICIAL VERIFICATION</p>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 24 }}><span style={{ width: 42, height: 42, borderRadius: "50%", background: "#e7f1e8", color: "#315d48", display: "grid", placeItems: "center", fontSize: 23 }}>✓</span><div><h1 style={{ fontSize: 32, margin: 0 }}>Certificate verified</h1><p style={{ color: "#315d48", fontWeight: 700, marginTop: 5 }}>This is a valid TROVIO Academy certificate.</p></div></div>
    <div className="dashboard-empty" style={{ marginTop: 28 }}><p className="eyebrow">CERTIFICATE HOLDER</p><h2>{student?.full_name || "Learner"}</h2><p style={{ marginTop: 12 }}>Assessment passed</p><h3 style={{ color: "#14233b", fontSize: 22 }}>{assessment?.title || course?.title || "TROVIO Academy Programme"}</h3><p style={{ marginTop: 18 }}>Certificate No. <strong>{certificate.certificate_number}</strong></p><p>Issued {new Date(certificate.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p></div>
    <p style={{ color: "#69766f", fontSize: 11, marginTop: 22 }}>Verification is provided by TROVIO Academy using its official certificate register.</p>
  </section></main>;
}
