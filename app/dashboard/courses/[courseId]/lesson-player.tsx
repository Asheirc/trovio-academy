"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { saveLessonProgress } from "./actions";

type Resource = { title?: string; url?: string };
type Lesson = {
  id: string;
  section_id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  resources: Resource[] | null;
  duration_seconds: number;
  sort_order: number;
  is_preview: boolean;
};
type Section = { id: string; title: string; sort_order: number };
type Progress = {
  lesson_id: string;
  watched_seconds: number;
  last_position_seconds: number;
  is_completed: boolean;
};

function getVideoSource(rawUrl: string | null) {
  if (!rawUrl) return { kind: "none" as const, url: "" };
  try {
    const url = new URL(rawUrl);
    if (!["https:", "http:"].includes(url.protocol)) return { kind: "none" as const, url: "" };
    const host = url.hostname.replace(/^www\./, "");
    let youtubeId = "";
    if (host === "youtu.be") youtubeId = url.pathname.slice(1);
    if (host.endsWith("youtube.com")) {
      youtubeId = url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] || "";
    }
    if (youtubeId) return { kind: "embed" as const, url: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}` };
    if (host.endsWith("vimeo.com")) {
      const id = url.pathname.split("/").filter(Boolean).pop() || "";
      if (/^\d+$/.test(id)) return { kind: "embed" as const, url: `https://player.vimeo.com/video/${id}` };
    }
    if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return { kind: "file" as const, url: url.toString() };
    return { kind: "external" as const, url: url.toString() };
  } catch {
    return { kind: "none" as const, url: "" };
  }
}

export default function LessonPlayer({
  courseId,
  sections,
  lessons,
  progress,
}: {
  courseId: string;
  sections: Section[];
  lessons: Lesson[];
  progress: Progress[];
}) {
  const [activeId, setActiveId] = useState(lessons[0]?.id ?? "");
  const [completedIds, setCompletedIds] = useState(() => new Set(progress.filter((item) => item.is_completed).map((item) => item.lesson_id)));
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeLesson = lessons.find((lesson) => lesson.id === activeId) ?? lessons[0];
  const source = getVideoSource(activeLesson?.video_url ?? null);
  const activeProgress = progress.find((item) => item.lesson_id === activeLesson?.id);
  const completedCount = completedIds.size;
  const completionPercent = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;

  const groupedSections = useMemo(
    () => sections.map((section) => ({ ...section, lessons: lessons.filter((lesson) => lesson.section_id === section.id) })),
    [sections, lessons]
  );

  function persist(position: number, markComplete = false) {
    if (!activeLesson) return;
    setNotice("");
    startTransition(async () => {
      const result = await saveLessonProgress(
        courseId,
        activeLesson.id,
        position,
        markComplete || completedIds.has(activeLesson.id)
      );
      if (!result.ok) {
        setNotice(result.message || "Could not save progress.");
        return;
      }
      if (markComplete) {
        setCompletedIds((current) => new Set(current).add(activeLesson.id));
        setNotice("Lesson completed — your progress is saved.");
      } else {
        setNotice("Progress saved.");
      }
    });
  }

  function goToNextLesson() {
    const index = lessons.findIndex((lesson) => lesson.id === activeLesson?.id);
    if (index >= 0 && index < lessons.length - 1) setActiveId(lessons[index + 1].id);
  }

  if (!activeLesson) {
    return (
      <div className="dashboard-empty" style={{ marginTop: 18 }}>
        <h2>Lessons are being prepared.</h2>
        <p>Your instructor has not added lessons to this course yet.</p>
      </div>
    );
  }

  return (
    <section style={{ marginTop: 30 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
        <div><p className="eyebrow">YOUR LEARNING PROGRESS</p><strong>{completedCount} of {lessons.length} lessons completed</strong></div>
        <strong style={{ color: "#315d48", fontSize: 22 }}>{completionPercent}%</strong>
      </div>
      <div style={{ height: 9, borderRadius: 99, background: "#e6ebe5", overflow: "hidden", marginBottom: 24 }}>
        <div style={{ height: "100%", width: `${completionPercent}%`, background: "#315d48", borderRadius: 99, transition: "width .2s ease" }} />
      </div>

      <div className="tro-lesson-layout" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.7fr) minmax(260px, 1fr)", gap: 22, alignItems: "start" }}>
        <div>
          <div style={{ background: "#101916", borderRadius: 16, overflow: "hidden", aspectRatio: "16 / 9", display: "grid", placeItems: "center" }}>
            {source.kind === "file" ? (
              <video
                key={activeLesson.id}
                ref={videoRef}
                src={source.url}
                controls
                playsInline
                style={{ width: "100%", height: "100%", background: "#101916" }}
                onLoadedMetadata={(event) => {
                  const saved = activeProgress?.last_position_seconds ?? 0;
                  if (saved > 0 && !completedIds.has(activeLesson.id)) event.currentTarget.currentTime = saved;
                }}
                onPause={(event) => persist(event.currentTarget.currentTime)}
                onEnded={(event) => persist(event.currentTarget.duration || event.currentTarget.currentTime, true)}
              />
            ) : source.kind === "embed" ? (
              <iframe key={activeLesson.id} src={source.url} title={activeLesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen style={{ width: "100%", height: "100%", border: 0 }} />
            ) : source.kind === "external" ? (
              <a href={source.url} target="_blank" rel="noreferrer" style={{ color: "white", padding: 24, textAlign: "center" }}>Open lesson video in a new tab ↗</a>
            ) : (
              <div style={{ color: "white", padding: 24, textAlign: "center" }}>Video will be available soon.</div>
            )}
          </div>

          <div style={{ padding: "22px 2px" }}>
            <p className="eyebrow">NOW LEARNING</p>
            <h2 style={{ marginTop: 6 }}>{activeLesson.title}</h2>
            {activeLesson.description ? <p style={{ lineHeight: 1.8, whiteSpace: "pre-wrap", marginTop: 12 }}>{activeLesson.description}</p> : null}
            {activeLesson.duration_seconds > 0 ? <p style={{ color: "#68756d", marginTop: 10 }}>{Math.ceil(activeLesson.duration_seconds / 60)} minutes</p> : null}

            {activeLesson.resources?.length ? (
              <div style={{ marginTop: 22, padding: 18, border: "1px solid #e3e9e2", borderRadius: 12 }}>
                <strong>Study materials</strong>
                <ul style={{ marginTop: 10, paddingLeft: 20, display: "grid", gap: 8 }}>
                  {activeLesson.resources.map((resource, index) => {
                    if (!resource.url) return null;
                    try {
                      const url = new URL(resource.url);
                      if (!["https:", "http:"].includes(url.protocol)) return null;
                    } catch { return null; }
                    return <li key={index}><a className="text-link" href={resource.url} target="_blank" rel="noreferrer">{resource.title || "Download study material"} ↗</a></li>;
                  })}
                </ul>
              </div>
            ) : null}

            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 22 }}>
              <button
                type="button"
                className="button button-green"
                disabled={isPending || completedIds.has(activeLesson.id)}
                onClick={() => persist(videoRef.current?.currentTime ?? activeProgress?.last_position_seconds ?? 0, true)}
              >
                {completedIds.has(activeLesson.id) ? "✓ Completed" : isPending ? "Saving…" : "Mark as completed"}
              </button>
              <button type="button" className="button button-primary" onClick={goToNextLesson} disabled={lessons.findIndex((lesson) => lesson.id === activeLesson.id) === lessons.length - 1}>
                Next lesson →
              </button>
            </div>
            {notice ? <p role="status" style={{ color: notice.startsWith("Lesson completed") || notice === "Progress saved." ? "#315d48" : "#a33", marginTop: 12 }}>{notice}</p> : null}
          </div>
        </div>

        <aside style={{ border: "1px solid #e2e8e1", borderRadius: 16, overflow: "hidden", background: "white" }}>
          <div style={{ padding: 18, borderBottom: "1px solid #e7ece6" }}>
            <p className="eyebrow">COURSE CONTENT</p>
            <strong>{lessons.length} lessons · {completionPercent}% complete</strong>
          </div>
          <div style={{ maxHeight: 620, overflowY: "auto" }}>
            {groupedSections.map((section, sectionIndex) => (
              <div key={section.id}>
                <div style={{ padding: "14px 16px", background: "#f5f7f3", fontWeight: 700, fontSize: 13 }}>
                  {sectionIndex + 1}. {section.title}
                </div>
                {section.lessons.map((lesson, lessonIndex) => {
                  const isActive = lesson.id === activeLesson.id;
                  const isComplete = completedIds.has(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => { setActiveId(lesson.id); setNotice(""); }}
                      style={{ width: "100%", border: 0, borderBottom: "1px solid #edf0ec", padding: "14px 16px", display: "flex", gap: 10, textAlign: "left", alignItems: "flex-start", background: isActive ? "#edf4ed" : "white", color: "#23352b", cursor: "pointer" }}
                    >
                      <span style={{ width: 24, height: 24, borderRadius: 99, display: "grid", placeItems: "center", flexShrink: 0, background: isComplete ? "#315d48" : "#e9eee8", color: isComplete ? "white" : "#536359", fontSize: 12 }}>{isComplete ? "✓" : lessonIndex + 1}</span>
                      <span style={{ flex: 1, fontSize: 13, fontWeight: isActive ? 700 : 500, lineHeight: 1.5 }}>{lesson.title}{lesson.duration_seconds > 0 ? <small style={{ display: "block", color: "#758078", marginTop: 3 }}>{Math.ceil(lesson.duration_seconds / 60)} min</small> : null}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>
      </div>
      <style jsx>{`@media (max-width: 760px) { .tro-lesson-layout { grid-template-columns: 1fr !important; } }`}</style>
    </section>
  );
}
