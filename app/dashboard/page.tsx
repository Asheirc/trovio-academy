import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "./logout-button";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.role === "staff") redirect("/staff");

  if (!profile) {
    return (
      <main className="dashboard-page">
        <section className="dashboard-panel">
          <p className="eyebrow">ACCOUNT SETUP</p>
          <h1>Preparing your learning space.</h1>
          <p>Your account is signed in, but your student profile is not ready yet. Please refresh in a moment.</p>
          <Link className="text-link" href="/">Return home →</Link>
        </section>
      </main>
    );
  }

  const [{ data: enrollments }, { data: announcements }, { data: readReceipts }] = await Promise.all([supabase
    .from("enrollments")
    .select("course_id, status, enrolled_at")
    .eq("student_id", userId)
    .in("status", ["active", "completed"])
    .order("enrolled_at", { ascending: false }),
    supabase.from("announcements").select("id").order("created_at", { ascending: false }).limit(100),
    supabase.from("announcement_reads").select("announcement_id").eq("student_id", userId),
  ]);
  const readIds = new Set((readReceipts ?? []).map((item) => item.announcement_id));
  const unreadCount = (announcements ?? []).filter((item) => !readIds.has(item.id)).length;

  const courseIds = [...new Set((enrollments ?? []).map((item) => item.course_id))];
  const { data: courses } = courseIds.length
    ? await supabase
        .from("courses")
        .select("id, title, short_description, category, level, language")
        .in("id", courseIds)
        .eq("status", "published")
    : { data: [] };

  const courseList = (courses ?? []).map((course) => ({
    ...course,
    enrollmentStatus: enrollments?.find((item) => item.course_id === course.id)?.status ?? "active",
  }));

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </Link>
        <div className="dashboard-top-actions">
          <Link href="/dashboard/notifications">Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}</Link>
          <Link href="/dashboard/live-classes">Live classes</Link>
          <Link href="/dashboard/recorded-classes">Recorded classes</Link>
          <Link href="/dashboard/certificates">Certificates</Link>
          <LogoutButton />
        </div>
      </header>

      <section className="dashboard-panel">
        <p className="eyebrow">STUDENT DASHBOARD</p>
        <h1>Welcome{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}.</h1>
        <p className="dashboard-intro">Your learning journey starts here. Your enrolled courses and progress appear below.</p>

        {courseList.length > 0 ? (
          <div className="dashboard-course-list" style={{ marginTop: 32, display: "grid", gap: 16 }}>
            {courseList.map((course) => (
              <Link
                key={course.id}
                href={`/dashboard/courses/${course.id}`}
                style={{ display: "block", color: "inherit", textDecoration: "none" }}
              >
                <article className="dashboard-empty" style={{ marginTop: 0, cursor: "pointer" }}>
                  <p className="eyebrow">{course.category || "YOUR COURSE"} · {(course.level || "ALL LEVELS").toUpperCase()}</p>
                  <h2>{course.title}</h2>
                  <p>{course.short_description || "Your enrolled learning programme."}</p>
                  <p style={{ color: "#315d48", fontWeight: 700 }}>
                    {course.enrollmentStatus === "completed" ? "Course completed" : "Enrollment active"}
                  </p>
                  <p>Open course and view curriculum →</p>
                </article>
              </Link>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty">
            <span className="dashboard-empty-icon">✳</span>
            <h2>Your learning space is ready.</h2>
            <p>You haven’t enrolled in a published course yet. Explore the programmes and check back as new lessons become available.</p>
            <Link className="button button-green" href="/#courses">Explore programmes <span>↗</span></Link>
          </div>
        )}
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
