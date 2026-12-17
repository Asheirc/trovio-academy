import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const supabase = await createClient();
  const { data: courses, error } = await supabase
    .from("courses")
    .select("id, title, short_description, category, level, language")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/" aria-label="TROVIO Academy home">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </Link>
        <div className="dashboard-top-actions">
          <Link href="/">Home</Link>
          <Link href="/login">Log in</Link>
          <Link href="/register">Create account</Link>
        </div>
      </header>

      <section className="dashboard-panel">
        <p className="eyebrow">TROVIO ACADEMY · COURSE CATALOGUE</p>
        <h1>Explore our programmes.</h1>
        <p className="dashboard-intro">
          Practical learning paths for marketplace operators, e-commerce founders and growing brands.
        </p>

        {error ? (
          <div className="dashboard-empty" style={{ marginTop: 28 }}>
            <h2>Courses are temporarily unavailable.</h2>
            <p>Please try again shortly, or return to the home page.</p>
          </div>
        ) : courses && courses.length > 0 ? (
          <div className="dashboard-course-list" style={{ marginTop: 32, display: "grid", gap: 16 }}>
            {courses.map((course, index) => (
              <article className="dashboard-empty" key={course.id} style={{ marginTop: 0 }}>
                <p className="eyebrow">
                  {String(index + 1).padStart(2, "0")} · {course.category || "MARKETPLACE OPERATIONS"}
                  {course.level ? ` · ${course.level}` : ""}
                </p>
                <h2>{course.title}</h2>
                <p>{course.short_description || "A structured programme from TROVIO Academy."}</p>
                {course.language ? <p>Language: {course.language}</p> : null}
                <Link className="button button-green" href={`/courses/${course.id}`}>
                  View programme details <span>↗</span>
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty" style={{ marginTop: 28 }}>
            <span className="dashboard-empty-icon">✳</span>
            <h2>New programmes are on the way.</h2>
            <p>There are no published courses in the catalogue yet. Please check back soon.</p>
            <Link className="button button-green" href="/">Back to home <span>↗</span></Link>
          </div>
        )}
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
