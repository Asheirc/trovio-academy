import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../../dashboard/logout-button";
import { createLesson, createSection, deleteLesson, deleteSection, setCourseStatus, updateSection } from "./actions";

type Props = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
};

const errors: Record<string, string> = {
  "section-required": "Enter a section title.",
  "section-save": "Could not save the section. Please try again.",
  "lesson-required": "Choose a section and enter a lesson title.",
  "lesson-invalid": "Check the video URL, material URL, and lesson duration.",
  "section-missing": "That section was not found in this course.",
  "lesson-save": "Could not save the lesson. Please try again.",
  publish: "Could not update the course status. Please try again.",
};

const notices: Record<string, string> = {
  section: "Section added successfully.",\n  "section-updated": "Section title updated successfully.",
  lesson: "Lesson added successfully.",
  deleted: "Content deleted successfully.",
  published: "Course published successfully. It is now visible in the public catalogue.",
  draft: "Course moved back to draft.",
};

type Resource = { title?: string; url?: string };

export default async function AdminCourseBuilderPage({ params, searchParams }: Props) {
  const { courseId } = await params;
  const query = await searchParams;
  const session = await createClient();
  const { data: claims } = await session.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await session.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const admin = createAdminSupabaseClient();
  const [{ data: course }, { data: sections }, { data: lessons }] = await Promise.all([
    admin.from("courses").select("id,title,slug,status").eq("id", courseId).maybeSingle(),
    admin.from("course_sections").select("id,title,sort_order").eq("course_id", courseId).order("sort_order", { ascending: true }),
    admin.from("lessons").select("id,section_id,title,description,video_url,duration_seconds,sort_order,is_preview,resources").eq("course_id", courseId).order("sort_order", { ascending: true }),
  ]);
  if (!course) notFound();

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/students">Students</Link><Link href="/admin/live-classes">Live classes</Link><LogoutButton /></div>
      </header>
      <section className="admin-content">
        <Link className="admin-back" href="/admin">← Back to courses</Link>
        <div className="admin-heading" style={{ marginTop: 22 }}>
          <div><span className="admin-kicker">COURSE BUILDER · {course.status.toUpperCase()}</span><h1>{course.title}</h1><p>Add and organise the learning content students will see inside this course.</p></div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}><form action={setCourseStatus}><input type="hidden" name="course_id" value={course.id} /><input type="hidden" name="status" value={course.status === "published" ? "draft" : "published"} /><button className={course.status === "published" ? "button button-primary" : "button button-green"} type="submit">{course.status === "published" ? "Move to draft" : "Publish course"} {course.status === "published" ? "↩" : "↗"}</button></form><Link className="button button-primary" href={`/admin/courses/${course.id}/assessments`}>Exams & Assignments ↗</Link><Link className="button button-green" href={`/dashboard/courses/${course.id}`}>Student course view ↗</Link></div>
        </div>
        {query.error && <p className="admin-error">{errors[query.error] || "Something went wrong while saving."}</p>}
        {query.saved && <p className="admin-notice">{notices[query.saved] || "Changes saved."}</p>}

        <section className="admin-card admin-new-course">
          <div className="admin-list-heading"><h2>Add a section</h2><span>{sections?.length ?? 0} sections</span></div>
          <form action={createSection}>
            <input type="hidden" name="course_id" value={course.id} />
            <div className="admin-form-grid">
              <label className="admin-field admin-field-wide"><span>Section title</span><input name="title" required maxLength={120} placeholder="e.g. Introduction to E-commerce" /></label>
            </div>
            <div className="admin-form-footer"><p>Sections group related lessons in the course curriculum.</p><button className="button button-green" type="submit">Add section ＋</button></div>
          </form>
        </section>

        <div style={{ display: "grid", gap: 22, marginTop: 24 }}>
          {(sections ?? []).map((section, index) => {
            const sectionLessons = (lessons ?? []).filter((lesson) => lesson.section_id === section.id);
            return (
              <section className="admin-card admin-new-course" key={section.id}>
                <div className="admin-list-heading"><div><span className="admin-kicker">SECTION {index + 1}</span><h2 style={{ marginTop: 8 }}>{section.title}</h2></div><span>{sectionLessons.length} lessons</span></div>
                <form action={updateSection} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginTop: 16 }}>
                  <input type="hidden" name="course_id" value={course.id} />
                  <input type="hidden" name="section_id" value={section.id} />
                  <label className="admin-field" style={{ flex: "1 1 260px" }}><span>Edit section title</span><input name="title" required maxLength={120} defaultValue={section.title} /></label>
                  <button className="button button-primary" type="submit">Save title</button>
                </form>
                {sectionLessons.length > 0 ? (
                  <div className="admin-table-wrap">
                    <table className="admin-table"><thead><tr><th>Lesson</th><th>Duration</th><th>Video / resource</th><th>Action</th></tr></thead><tbody>
                      {sectionLessons.map((lesson) => {
                        const resources = Array.isArray(lesson.resources) ? lesson.resources as Resource[] : [];
                        return <tr key={lesson.id}>
                          <td><strong>{lesson.title}</strong><small>{lesson.is_preview ? "Free preview" : "Enrolled students"}</small></td>
                          <td>{lesson.duration_seconds ? Math.ceil(lesson.duration_seconds / 60) + " min" : "—"}</td>
                          <td>{lesson.video_url ? <a className="text-link" href={lesson.video_url} target="_blank" rel="noreferrer">Open video ↗</a> : "No video"}{resources.map((resource, i) => <small key={i}><a href={resource.url} target="_blank" rel="noreferrer">{resource.title || "Study material"} ↗</a></small>)}</td>
                          <td><form action={deleteLesson}><input type="hidden" name="course_id" value={course.id} /><input type="hidden" name="lesson_id" value={lesson.id} /><button className="text-link" type="submit">Delete</button></form></td>
                        </tr>;
                      })}
                    </tbody></table>
                  </div>
                ) : <div className="admin-empty"><p>No lessons in this section yet. Add the first lesson below.</p></div>}
                <div style={{ marginTop: 24, padding: 22, background: "var(--paper)", border: "1px solid var(--line)" }}>
                  <h3 style={{ marginBottom: 18, color: "var(--navy)", fontFamily: "Manrope, sans-serif" }}>Add lesson</h3>
                  <form action={createLesson}>
                    <input type="hidden" name="course_id" value={course.id} /><input type="hidden" name="section_id" value={section.id} />
                    <div className="admin-form-grid">
                      <label className="admin-field admin-field-wide"><span>Lesson title *</span><input name="title" required maxLength={160} placeholder="e.g. What is E-commerce?" /></label>
                      <label className="admin-field admin-field-wide"><span>Description / learning notes</span><textarea name="description" rows={3} placeholder="What will students learn in this lesson?" /></label>
                      <label className="admin-field admin-field-wide"><span>Video URL (YouTube, Vimeo, or MP4 link)</span><input name="video_url" type="url" placeholder="https://..." /></label>
                      <label className="admin-field"><span>Duration (minutes)</span><input name="duration_minutes" type="number" min="0" max="10000" step="1" defaultValue="0" /></label>
                      <label className="admin-field"><span>Study material title</span><input name="resource_title" placeholder="e.g. Lesson notes PDF" /></label>
                      <label className="admin-field admin-field-wide"><span>Study material URL (PDF / document link)</span><input name="resource_url" type="url" placeholder="https://..." /></label>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 18, color: "var(--muted)", fontSize: 12 }}><input type="checkbox" name="is_preview" /> Make this lesson available as a free preview</label>
                    <div className="admin-form-footer"><p>Video and study materials are saved as secure links. Use links hosted by your video or file provider.</p><button className="button button-green" type="submit">Save lesson ＋</button></div>
                  </form>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
                  <form action={deleteSection}><input type="hidden" name="course_id" value={course.id} /><input type="hidden" name="section_id" value={section.id} /><button className="text-link" type="submit">Delete section and its lessons</button></form>
                </div>
              </section>
            );
          })}
        </div>
        {(!sections || sections.length === 0) && <section className="admin-card admin-empty" style={{ marginTop: 24 }}><h3>Your course is ready for its first section</h3><p>Add a section above, then start adding lessons, video links, and study materials.</p></section>}
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
