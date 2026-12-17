import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PageProps = {
  params: Promise<{ courseId: string }>;
};

export default async function StudentCoursePage({ params }: PageProps) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("status, enrolled_at")
    .eq("student_id", userId)
    .eq("course_id", courseId)
    .in("status", ["active", "completed"])
    .maybeSingle();

  if (!enrollment) notFound();

  const { data: course } = await supabase
    .from("courses")
    .select("id, title, short_description, description, category, level, language")
    .eq("id", courseId)
    .eq("status", "published")
    .maybeSingle();

  if (!course) notFound();

  const { data: sections } = await supabase
    .from("course_sections")
    .select("id, title, sort_order")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  const { data: lessons } = await supabase
    .from("lessons")
    .select("id, section_id, title, description, video_url, resources, duration_seconds, sort_order, is_preview")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  const { data: recordedClasses } = await supabase
    .from("live_classes")
    .select("id, title, scheduled_at, duration_minutes, recording_status, status")
    .eq("course_id", courseId)
    .eq("recording_status", "ready")
    .order("scheduled_at", { ascending: false });

  const lessonCount = lessons?.length ?? 0;

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </Link>
        <div className="dashboard-top-actions">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/dashboard/live-classes">Live classes</Link>
          <Link href="/dashboard/recorded-classes">Recorded classes</Link>
        </div>
      </header>

      <section className="dashboard-panel">
        <Link className="text-link" href="/dashboard">← Back to dashboard</Link>
        <p className="eyebrow" style={{ marginTop: 28 }}>{course.category || "YOUR COURSE"} · {(course.level || "ALL LEVELS").toUpperCase()}</p>
        <h1>{course.title}</h1>
        {course.short_description ? <p className="dashboard-intro">{course.short_description}</p> : null}
        {course.description ? <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, marginTop: 18 }}>{course.description}</p> : null}

        <div style={{ marginTop: 28, padding: 18, borderRadius: 14, background: "#f4f6f2" }}>
          <strong>{lessonCount} lessons</strong>
          <span style={{ marginLeft: 12, color: "#55705f" }}>· Enrollment {enrollment.status}</span>
        </div>

        <div style={{ marginTop: 32 }}>
          <h2>Course curriculum</h2>
          {sections && sections.length > 0 ? (
            <div style={{ display: "grid", gap: 18, marginTop: 18 }}>
              {sections.map((section, index) => {
                const sectionLessons = (lessons ?? []).filter((lesson) => lesson.section_id === section.id);
                return (
                  <article key={section.id} className="dashboard-empty" style={{ marginTop: 0 }}>
                    <p className="eyebrow">SECTION {index + 1}</p>
                    <h3>{section.title}</h3>
                    {sectionLessons.length > 0 ? (
                      <ol style={{ paddingLeft: 22, display: "grid", gap: 12 }}>
                        {sectionLessons.map((lesson) => (
                          <li key={lesson.id}>
                            <strong>{lesson.title}</strong>
                            {lesson.duration_seconds ? <span style={{ color: "#66736a" }}> · {Math.ceil(lesson.duration_seconds / 60)} min</span> : null}
                            {lesson.description ? <p style={{ marginTop: 5 }}>{lesson.description}</p> : null}
                            {lesson.video_url ? <p style={{ marginTop: 8 }}><a className="text-link" href={lesson.video_url} target="_blank" rel="noreferrer">Watch lesson video ↗</a></p> : null}
                            {Array.isArray(lesson.resources) && lesson.resources.length > 0 ? (
                              <ul style={{ marginTop: 8, paddingLeft: 18 }}>
                                {lesson.resources.map((resource: { title?: string; url?: string }, resourceIndex: number) => resource.url ? (
                                  <li key={resourceIndex}><a className="text-link" href={resource.url} target="_blank" rel="noreferrer">{resource.title || "Study material"} ↗</a></li>
                                ) : null)}
                              </ul>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    ) : <p>Lessons for this section will be added soon.</p>}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="dashboard-empty" style={{ marginTop: 18 }}>
              <span className="dashboard-empty-icon">✳</span>
              <h2>Course content is being prepared.</h2>
              <p>You are successfully enrolled. The instructor has not added sections or lessons to this course yet. Please check back soon.</p>
            </div>
          )}
        </div>

        {recordedClasses && recordedClasses.length > 0 ? (
          <div style={{ marginTop: 36 }}>
            <h2>Recorded Live Classes</h2>
            <p style={{ color: "#66736a", marginTop: 8 }}>Watch your completed classroom sessions again.</p>
            <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
              {recordedClasses.map((recordedClass) => (
                <article key={recordedClass.id} className="dashboard-empty" style={{ marginTop: 0, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
                  <div>
                    <p className="eyebrow">RECORDING READY</p>
                    <h3>{recordedClass.title && recordedClass.title !== "1" ? recordedClass.title : "Live class recording"}</h3>
                    <p style={{ color: "#66736a", marginTop: 6 }}>
                      {new Date(recordedClass.scheduled_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" })}
                      {recordedClass.duration_minutes ? ` · ${recordedClass.duration_minutes} min` : ""}
                    </p>
                  </div>
                  <Link className="button button-primary" href={`/dashboard/recorded-classes/${recordedClass.id}`}>Watch replay →</Link>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
