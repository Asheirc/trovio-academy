import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ courseId: string }> };

function durationLabel(seconds: number | null) {
  if (!seconds || seconds <= 0) return "Video lesson";
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

export default async function PublicCourseDetailPage({ params }: PageProps) {
  const { courseId } = await params;
  const supabase = await createClient();
  const [{ data: course }, { data: authData }] = await Promise.all([
    supabase.from("courses")
      .select("id, title, short_description, description, category, level, language, price_inr, price_aed")
      .eq("id", courseId).eq("status", "published").not("published_at", "is", null).maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  if (!course) notFound();

  const userId = authData?.claims?.sub;
  let isEnrolled = false;
  if (userId) {
    const { data: enrollment } = await supabase.from("enrollments")
      .select("id,status").eq("student_id", userId).eq("course_id", courseId)
      .in("status", ["active", "completed"]).maybeSingle();
    isEnrolled = Boolean(enrollment);
  }

  // Read only curriculum metadata with the server-only service client. Video URLs and resources are never sent to this public page.
  const admin = createAdminSupabaseClient();
  const [{ data: sections }, { data: lessons }] = await Promise.all([
    admin.from("course_sections").select("id,title,sort_order").eq("course_id", courseId).order("sort_order"),
    admin.from("lessons").select("id,section_id,title,description,duration_seconds,sort_order,is_preview").eq("course_id", courseId).order("sort_order"),
  ]);
  const lessonsBySection = new Map<string, typeof lessons>();
  for (const lesson of lessons ?? []) {
    const list = lessonsBySection.get(lesson.section_id) ?? [];
    list.push(lesson);
    lessonsBySection.set(lesson.section_id, list);
  }
  const lessonCount = lessons?.length ?? 0;
  const totalMinutes = (lessons ?? []).reduce((sum, lesson) => sum + (lesson.duration_seconds ?? 0), 0);
  const courseIdSafe = course.id;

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
        <div style={{ marginTop: 32, maxWidth: 900 }}>
          <p className="eyebrow">{course.category || "TROVIO ACADEMY PROGRAMME"}</p>
          <h1>{course.title}</h1>
          <p className="dashboard-intro" style={{ marginTop: 16 }}>{course.short_description || "A practical learning programme from TROVIO Academy."}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
            <span className="course-meta"><span>{course.level || "All levels"}</span></span>
            <span className="course-meta"><span>{course.language || "Language details available in class"}</span></span>
            <span className="course-meta"><span>{lessonCount} lessons</span></span>
            {totalMinutes > 0 ? <span className="course-meta"><span>{Math.ceil(totalMinutes / 60)}+ learning hours</span></span> : null}
          </div>
          {(course.price_inr || course.price_aed) ? (
            <p style={{ marginTop: 18, fontWeight: 700, fontSize: 20 }}>
              {course.price_inr ? `₹${course.price_inr.toLocaleString("en-IN")}` : ""}
              {course.price_inr && course.price_aed ? "  ·  " : ""}
              {course.price_aed ? `AED ${course.price_aed.toLocaleString("en-AE")}` : ""}
            </p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
            {isEnrolled ? (
              <Link className="button button-green" href={`/dashboard/courses/${courseIdSafe}`}>Go to your course <span>↗</span></Link>
            ) : userId ? (
              <Link className="button button-green" href={`/enroll/${courseIdSafe}`}>Enrol in this programme <span>↗</span></Link>
            ) : (
              <>
                <Link className="button button-green" href={`/register?courseId=${courseIdSafe}`}>Create account & enrol <span>↗</span></Link>
                <Link className="button button-dark" href={`/login?courseId=${courseIdSafe}`}>Already have an account? Log in</Link>
              </>
            )}
          </div>
        </div>

        {course.description ? (
          <section style={{ marginTop: 48, maxWidth: 900 }}>
            <p className="eyebrow">ABOUT THIS PROGRAMME</p>
            <p style={{ lineHeight: 1.85, whiteSpace: "pre-wrap", marginTop: 12 }}>{course.description}</p>
          </section>
        ) : null}

        <section style={{ marginTop: 52, maxWidth: 1000 }}>
          <p className="eyebrow">FULL COURSE CURRICULUM</p>
          <h2 style={{ marginTop: 8 }}>What’s inside this programme</h2>
          <p style={{ color: "#66736a", marginTop: 8, maxWidth: 700 }}>Explore the modules and lesson titles before you enrol. Lesson videos and downloadable materials become available inside the student learning room after enrolment.</p>
          {sections && sections.length > 0 ? (
            <div style={{ display: "grid", gap: 14, marginTop: 24 }}>
              {sections.map((section, index) => {
                const sectionLessons = lessonsBySection.get(section.id) ?? [];
                return (
                  <article key={section.id} className="dashboard-empty" style={{ marginTop: 0 }}>
                    <p className="eyebrow">MODULE {String(index + 1).padStart(2, "0")} · {sectionLessons.length} LESSON{sectionLessons.length === 1 ? "" : "S"}</p>
                    <h3 style={{ marginTop: 6 }}>{section.title}</h3>
                    {sectionLessons.length ? (
                      <ol style={{ display: "grid", gap: 10, margin: "16px 0 0", paddingLeft: 22 }}>
                        {sectionLessons.map((lesson, lessonIndex) => (
                          <li key={lesson.id} style={{ paddingLeft: 4 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                              <strong>{lesson.title || `Lesson ${lessonIndex + 1}`}</strong>
                              <span style={{ color: "#66736a", fontSize: 13 }}>{durationLabel(lesson.duration_seconds)}{lesson.is_preview ? " · Preview" : ""}</span>
                            </div>
                            {lesson.description ? <p style={{ marginTop: 5, lineHeight: 1.65, color: "#66736a" }}>{lesson.description}</p> : null}
                          </li>
                        ))}
                      </ol>
                    ) : <p style={{ marginTop: 10, color: "#66736a" }}>Lessons for this module are being prepared.</p>}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="dashboard-empty" style={{ marginTop: 20 }}>
              <h3>Course curriculum is being prepared.</h3>
              <p>The instructor is adding modules and lessons. Please check back soon.</p>
            </div>
          )}
        </section>

        <section className="dashboard-empty" style={{ marginTop: 52 }}>
          <p className="eyebrow">ENROLMENT</p>
          <h2>{isEnrolled ? "You’re already enrolled." : "Ready to start learning?"}</h2>
          <p>{isEnrolled ? "Your learning room is ready. Continue from your student dashboard." : "Create your student account or log in to enrol and access the course learning room."}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 18 }}>
            {isEnrolled ? (
              <Link className="button button-green" href={`/dashboard/courses/${courseIdSafe}`}>Open learning room ↗</Link>
            ) : userId ? (
              <Link className="button button-green" href={`/enroll/${courseIdSafe}`}>Enrol now ↗</Link>
            ) : (
              <Link className="button button-green" href={`/register?courseId=${courseIdSafe}`}>Create student account ↗</Link>
            )}
          </div>
        </section>
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
