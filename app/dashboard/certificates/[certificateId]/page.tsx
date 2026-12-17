import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CertificatePrintButton from "./print-button";
import styles from "./certificate.module.css";

export default async function CertificatePage({ params }: { params: Promise<{ certificateId: string }> }) {
  const { certificateId } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: certificate } = await supabase.from("certificates")
    .select("id,student_id,course_id,assessment_id,certificate_number,issued_at")
    .eq("id", certificateId).eq("student_id", userId).maybeSingle();
  if (!certificate) notFound();
  const [{ data: student }, { data: course }, { data: assessment }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    supabase.from("courses").select("title").eq("id", certificate.course_id).maybeSingle(),
    certificate.assessment_id ? supabase.from("assessments").select("title").eq("id", certificate.assessment_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const verifyUrl = `https://trovio-academy.vercel.app/verify/${certificate.certificate_number}`;

  return <main className={styles.page}>
    <div className={styles.toolbar}><Link href="/dashboard/certificates">← My certificates</Link><CertificatePrintButton /></div>
    <article className={styles.certificate}>
      <div className={styles.inner}>
        <div className={styles.brand}><span className={styles.mark}>T</span><span><strong>TROVIO</strong><small>ACADEMY</small></span></div>
        <p className={styles.kicker}>CERTIFICATE OF ACHIEVEMENT</p>
        <h1>Certificate</h1>
        <p className={styles.intro}>This certificate is proudly presented to</p>
        <h2 className={styles.student}>{student?.full_name || "Learner"}</h2>
        <div className={styles.rule}></div>
        <p className={styles.intro}>for successfully passing the assessment</p>
        <h3 className={styles.course}>{assessment?.title || course?.title || "TROVIO Academy Programme"}</h3>
        <p className={styles.body}>demonstrating achievement by meeting the required passing score of at least 60%.</p>
        <div className={styles.footer}>
          <div><span className={styles.signature}>TROVIO Academy</span><span className={styles.line}></span><small>ACADEMY AUTHORISATION</small></div>
          <div className={styles.seal}><span>✦</span><small>VERIFIED<br/>ACHIEVEMENT</small></div>
          <div><strong>{new Date(certificate.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</strong><span className={styles.line}></span><small>DATE OF ISSUE</small></div>
        </div>
        <div className={styles.meta}><span>Certificate No. <strong>{certificate.certificate_number}</strong></span><span>Verify: {verifyUrl}</span></div>
      </div>
    </article>
    <p className={styles.hint}>To save as PDF, choose “Save as PDF” in your browser’s print dialog.</p>
  </main>;
}
