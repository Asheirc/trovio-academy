import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ courseId: string }> };

const amazonModules = [
  { title: "Amazon Marketplace Foundations", detail: "Understand the Amazon marketplace, seller account types, Seller Central navigation and the end-to-end selling process." },
  { title: "Seller Account Operations", detail: "Learn account setup concepts, settings, policies, performance notifications and day-to-day account health routines." },
  { title: "Product Research & Catalogue", detail: "Explore product opportunities, category and listing requirements, product identifiers, variations and catalogue quality." },
  { title: "Listing Creation & SEO", detail: "Build clear product detail pages with titles, bullet points, descriptions, images, keywords and search-friendly content." },
  { title: "Inventory & Fulfilment", detail: "Understand FBA and merchant-fulfilled workflows, stock planning, shipment preparation, order handling and returns." },
  { title: "Pricing, Promotions & Growth", detail: "Learn pricing fundamentals, deals, coupons, advertising basics, sales analysis and practical growth decisions." },
  { title: "Reports & Account Health", detail: "Read business reports, monitor key performance indicators and identify operational issues before they affect sales." },
];

export default async function PublicCourseDetailPage({ params }: PageProps) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, short_description, description, category, level, language")
    .eq("id", courseId)
    .eq("status", "published")
    .maybeSingle();

  if (!course) notFound();

  const isAmazon = course.title.toLowerCase().includes("amazon");
  const modules = isAmazon
    ? amazonModules
    : [
        { title: "Programme foundations", detail: "Understand the core concepts, tools and workflows covered in this learning programme." },
        { title: "Practical operations", detail: "Follow structured lessons and examples to understand how the process works in real business situations." },
        { title: "Performance & improvement", detail: "Learn how to review outcomes, identify opportunities and improve your operating approach." },
      ];

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/" aria-label="TROVIO Academy home">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </Link>
        <div className="dashboard-top-actions">
          <Link href="/courses">All programmes</Link>
          <Link href="/login">Log in</Link>
        </div>
      </header>

      <section className="dashboard-panel">
        <Link className="text-link" href="/courses">← Back to all programmes</Link>
        <div style={{ marginTop: 32, maxWidth: 850 }}>
          <p className="eyebrow">{course.category || "TROVIO ACADEMY PROGRAMME"}</p>
          <h1>{course.title}</h1>
          <p className="dashboard-intro" style={{ marginTop: 16 }}>
            {course.short_description || course.description || "A practical learning programme from TROVIO Academy."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
            <span className="course-meta"><span>{course.level || "All levels"}</span></span>
            <span className="course-meta"><span>{course.language || "Language details available in class"}</span></span>
            <span className="course-meta"><span>Structured video lessons</span></span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
            <Link className="button button-green" href="/register">Enquire / Get started <span>↗</span></Link>
            <Link className="button button-dark" href="/login">Student login</Link>
          </div>
        </div>

        {course.description ? (
          <section style={{ marginTop: 48, maxWidth: 850 }}>
            <p className="eyebrow">ABOUT THIS PROGRAMME</p>
            <p style={{ lineHeight: 1.85, whiteSpace: "pre-wrap", marginTop: 12 }}>{course.description}</p>
          </section>
        ) : null}

        <section style={{ marginTop: 52 }}>
          <p className="eyebrow">LEARNING ROADMAP</p>
          <h2 style={{ marginTop: 8 }}>What you’ll learn</h2>
          <p style={{ color: "#66736a", marginTop: 8, maxWidth: 680 }}>
            A structured path that takes you from the fundamentals to confident day-to-day operations.
          </p>
          <div style={{ display: "grid", gap: 14, marginTop: 24, maxWidth: 900 }}>
            {modules.map((module, index) => (
              <article key={module.title} className="dashboard-empty" style={{ marginTop: 0, display: "grid", gridTemplateColumns: "48px 1fr", gap: 16 }}>
                <span style={{ color: "#55705f", fontWeight: 700, fontSize: 18 }}>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{module.title}</h3>
                  <p style={{ marginTop: 7, lineHeight: 1.7 }}>{module.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section style={{ marginTop: 52, maxWidth: 900 }}>
          <p className="eyebrow">WHO IS THIS FOR?</p>
          <h2 style={{ marginTop: 8 }}>Designed for practical learners</h2>
          <div className="dashboard-course-list" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginTop: 20 }}>
            {(isAmazon
              ? ["Beginners entering e-commerce", "Existing Amazon sellers", "E-commerce executives", "Brand owners and entrepreneurs"]
              : ["Beginners exploring the subject", "Working professionals", "Business owners and founders", "Career-focused learners"]
            ).map((item) => (
              <div className="dashboard-empty" key={item} style={{ marginTop: 0 }}>
                <p>✳ {item}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-empty" style={{ marginTop: 52 }}>
          <p className="eyebrow">TAKE THE NEXT STEP</p>
          <h2>Ready to start learning?</h2>
          <p>Create your student account to get started with TROVIO Academy.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 18 }}>
            <Link className="button button-green" href="/register">Create student account <span>↗</span></Link>
            <Link className="text-link" href="/courses">Explore other programmes →</Link>
          </div>
        </section>
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
