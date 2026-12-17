import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LessonPlayer from "./lesson-player";

type PageProps = {
  params: Promise<{ courseId: string }>;
};

export default async function StudentCoursePage({ params }: PageProps) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  const isAdmin = profile?.role === "admin";

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("status, enrolled_at")
    .eq("student_id", userId)
    .eq("course_id", courseId)
    .in("status", ["active", "completed"])
    .maybeSingle();

  // Admins can preview a course from the Course Builder without enrolling.
  if (!isAdmin && !enrollment) notFound();

  let courseQuery = supabase
    .from("courses")
    .select("id, title, short_description, description, category, level, language")
    .eq("id", courseId);
  if (!isAdmin) courseQuery = courseQuery.eq("status", "published");
  const { data: course } = await courseQuery.maybeSingle();

  if (!course) notFound();

  const contentClient = isAdmin ? createAdminSupabaseClient() : supabase;
  const [{ data: sections }, { data: lessons }, { data: recordedClasses }] = await Promise.all([
    contentClient
      .from("course_sections")
      .select("id, title, sort_order")
      .eq("course_id", courseId)
      .order("sort_order", { ascending: true }),
    contentClient
      .from("lessons")
      .select("id, section_id, title, description, video_url, resources, duration_seconds, sort_order, is_preview")
      .eq("course_id", courseId)
      .order("sort_order", { ascending: true }),
    contentClient
      .from("live_classes")
      .select("id, title, scheduled_at, duration_minutes, recording_status, status")
      .eq("course_id", courseId)
      .eq("recording_status", "ready")
      .order("scheduled_at", { ascending: false }),
  ]);

  const lessonIds = (lessons ?? []).map((lesson) => lesson.id);
  const { data: progress } = lessonIds.length
    ? await supabase
        .from("lesson_progress")
        .select("lesson_id, watched_seconds, last_position_seconds, is_completed")
        .eq("student_id", userId)
        .in("lesson_id", lessonIds)
    : { data: [] };

  const lessonCount = lessons?.length ?? 0;
  const completedCount = (progress ?? []).filter((item) => item.is_completed).length;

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

        <div style={{ marginTop: 28, padding: 18, borderRadius: 14, background: "#f4f6f2", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <strong>{lessonCount} lessons</strong>
          <span style={{ color: "#55705f" }}>{completedCount} completed · {isAdmin ? "Admin preview" : `Enrollment ${enrollment?.status}`}</span>
        </div>

        <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}><Link className="button button-primary" href={`/dashboard/courses/${courseId}/assessments`}>Exams & Assignments →</Link><Link className="button button-primary" href="/dashboard/live-classes">Join live classes →</Link></div>

        <div style={{ marginTop: 32 }}>
          <h2>Course learning room</h2>
          {sections && sections.length > 0 && lessonCount > 0 ? (
            <LessonPlayer
              courseId={courseId}
              sections={sections}
              lessons={lessons ?? []}
              progress={progress ?? []}
            />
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
