import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const supabase = await createClient();
  const { data: course, error } = await supabase.from("courses")
    .select("id,title,short_description,description,price_inr,compare_at_price_inr")
    .eq("slug", "e-commerce-mastering-uae-india-shopify")
    .eq("status", "published").not("published_at", "is", null).maybeSingle();

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/" aria-label="TROVIO Academy home"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="dashboard-top-actions"><Link href="/">Home</Link><Link href="/login">Student / Staff Login</Link></div>
      </header>
      <section className="dashboard-panel">
        <p className="eyebrow">TROVIO ACADEMY · FEATURED MASTERCLASS</p>
        <h1>One complete e-commerce programme.</h1>
        <p className="dashboard-intro">Marketplace operations, sourcing, Shopify and brand building — brought together in one structured 30-day programme.</p>
        {error ? (
          <div className="dashboard-empty" style={{ marginTop: 28 }}><h2>Programme details are temporarily unavailable.</h2><p>Please try again shortly, or return to the home page.</p></div>
        ) : course ? (
          <article className="dashboard-empty" style={{ marginTop: 28 }}>
            <p className="eyebrow">30 DAYS · 30 LESSONS · 30 LIVE LEARNING HOURS</p>
            <h2>{course.title}</h2>
            <p>{course.short_description || course.description || "A structured programme from TROVIO Academy."}</p>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", margin: "20px 0" }}>
              <strong style={{ fontSize: 30, color: "var(--green)" }}>₹{course.price_inr.toLocaleString("en-IN")}</strong>
              {course.compare_at_price_inr > course.price_inr ? <><span style={{ textDecoration: "line-through", opacity: .65 }}>₹{course.compare_at_price_inr.toLocaleString("en-IN")}</span><span className="eyebrow">50% OFF</span></> : null}
            </div>
            <Link className="button button-green" href={`/courses/${course.id}`}>View programme & enrol <span>↗</span></Link>
          </article>
        ) : (
          <div className="dashboard-empty" style={{ marginTop: 28 }}><span className="dashboard-empty-icon">✳</span><h2>Masterclass details are being updated.</h2><p>Please check back soon.</p><Link className="button button-green" href="/">Back to home <span>↗</span></Link></div>
        )}
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO INCORPORATION</footer>
    </main>
  );
}
