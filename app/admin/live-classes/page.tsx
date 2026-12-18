import { requireModuleAccess } from "@/lib/auth/staff-access";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "../../dashboard/logout-button";
import { createLiveClass, createIntroClass, updateLiveClassStatus } from "./actions";

type Props = { searchParams: Promise<{ created?: string; intro_created?: string; updated?: string; error?: string }> };

export default async function AdminLiveClassesPage({ searchParams }: Props) {
  const { supabase, userId, isAdmin, profile } = await requireModuleAccess("live_classes");
  const canManageAll = isAdmin || profile.staff_roles?.includes("live_class_manager");
  const admin = createAdminSupabaseClient();

  const [{ data: courses }, { data: classes }, params] = await Promise.all([
    canManageAll ? admin.from("courses").select("id,title").order("created_at", { ascending: false }) : admin.from("courses").select("id,title").eq("instructor_id", userId).order("created_at", { ascending: false }),
    admin.from("live_classes").select("id,title,course_id,scheduled_at,duration_minutes,status,time_zone,recording_status,recording_error,public_intro").order("scheduled_at", { ascending: false }),
    searchParams,
  ]);
  const courseNames = new Map((courses || []).map((course) => [course.id, course.title]));
  const assignedCourseIds = new Set((courses ?? []).map((course) => course.id));
  const visibleClasses = canManageAll ? (classes ?? []) : (classes ?? []).filter((item) => assignedCourseIds.has(item.course_id));
  const introClassIds = visibleClasses.filter((item) => item.public_intro).map((item) => item.id);
  const { data: introGuests } = introClassIds.length
    ? await admin.from("live_class_intro_guests").select("live_class_id,guest_name,first_joined_at").in("live_class_id", introClassIds).order("first_joined_at", { ascending: false })
    : { data: [] as { live_class_id: string; guest_name: string; first_joined_at: string }[] };
  const guestNamesByClass = new Map<string, string[]>();
  for (const guest of introGuests ?? []) guestNamesByClass.set(guest.live_class_id, [...(guestNamesByClass.get(guest.live_class_id) || []), guest.guest_name]);
  const errors: Record<string, string> = {
    required: "Please complete the required fields and check the duration.",
    date: "Please select a valid date and time.", save: "The class could not be saved. Please try again.", status: "Invalid class status.", recording_config: "Recording setup is not complete. Check the Cloudflare R2 keys and LiveKit server keys in Vercel.", recording_start: "The class could not start recording. Check the recording storage settings.", recording_stop: "The recording could not be stopped. Please retry.", recording_exists: "This class already has a recording session.",
  };

  return <main className="admin-shell">
    <header className="admin-topbar">
      <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
      <div className="admin-top-actions"><Link href="/admin">Course management</Link><LogoutButton /></div>
    </header>
    <section className="admin-content">
      <div className="admin-heading"><div><span className="admin-kicker">LIVE CLASSROOM</span><h1>Live class schedule</h1><p>Schedule interactive video classes and manage each session.</p></div></div>
      {params.created && <p className="admin-notice">Live class scheduled successfully.</p>}
      {params.intro_created && <p className="admin-notice">Free introduction class created. Its public link is available below.</p>}
      {params.updated && <p className="admin-notice">Class status updated.</p>}
      {params.error && <p className="admin-error">{errors[params.error] || "Something went wrong."}</p>}
      <section className="admin-card live-schedule-card">
        <div className="admin-list-heading"><h2>Schedule a class</h2><span>{canManageAll ? "Administrator / Live Class Manager" : "Instructor access"}</span></div>
        {!courses?.length ? <p>Create a course before scheduling a live class.</p> : <form action={createLiveClass} className="admin-form-grid">
          <label className="admin-field">Course<select name="course_id" required defaultValue=""><option value="" disabled>Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
          <label className="admin-field">Class title<input name="title" required maxLength={120} placeholder="e.g. Amazon UAE – Live Q&A" /></label>
          <label className="admin-field admin-field-wide">Description (optional)<textarea name="description" rows={2} maxLength={500} placeholder="What will students learn in this session?" /></label>
          <label className="admin-field">Date & time<input type="datetime-local" name="scheduled_at" required /></label>
          <label className="admin-field">Time zone<select name="time_zone" defaultValue="Asia/Dubai"><option value="Asia/Dubai">UAE – Dubai</option><option value="Asia/Kolkata">India – Kolkata</option><option value="Asia/Riyadh">Saudi Arabia – Riyadh</option><option value="UTC">UTC</option></select></label>
          <label className="admin-field">Duration (minutes)<input type="number" name="duration_minutes" min="5" max="360" defaultValue="60" required /></label>
          <div className="admin-form-footer admin-field-wide"><p>Students with an active enrollment in this course can join. Camera and microphone permissions are required.</p><button className="button button-green" type="submit">Schedule live class <span>＋</span></button></div>
        </form>}
      </section>
      <section className="admin-card live-schedule-card">
        <div className="admin-list-heading"><h2>Create free introduction class</h2><span>Public guest access</span></div>
        {!courses?.length ? <p>Create a course before scheduling an introduction class.</p> : <form action={createIntroClass} className="admin-form-grid">
          <label className="admin-field">Related course<select name="course_id" required defaultValue=""><option value="" disabled>Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
          <label className="admin-field">Session title<input name="title" required maxLength={120} defaultValue="Free Course Introduction – TROVIO Academy" /></label>
          <label className="admin-field admin-field-wide">What will be covered?<textarea name="description" rows={2} maxLength={500} defaultValue="Course overview, learning format, marketplace channels, practical skills and enrollment guidance." /></label>
          <label className="admin-field">Date & time<input type="datetime-local" name="scheduled_at" required /></label>
          <label className="admin-field">Time zone<select name="time_zone" defaultValue="Asia/Dubai"><option value="Asia/Dubai">UAE – Dubai</option><option value="Asia/Kolkata">India – Kolkata</option><option value="Asia/Riyadh">Saudi Arabia – Riyadh</option><option value="UTC">UTC</option></select></label>
          <label className="admin-field">Duration (minutes)<input type="number" name="duration_minutes" min="5" max="180" defaultValue="45" required /></label>
          <div className="admin-form-footer admin-field-wide"><p>Anyone with the link can join without an account. They only need to enter their name. Start the session before sharing the link.</p><button className="button button-green" type="submit">Create free intro class <span>＋</span></button></div>
        </form>}
      </section>
      <section className="admin-card live-list-card">
        <div className="admin-list-heading"><h2>All live classes</h2><span>{visibleClasses.length} sessions</span></div>
        {!visibleClasses.length ? <div className="admin-empty"><span>◉</span><h3>No live classes scheduled</h3><p>Your scheduled sessions will appear here.</p></div> : <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Class</th><th>Course</th><th>Date & time</th><th>Status</th><th>Recording</th><th>Actions</th></tr></thead>
          <tbody>{visibleClasses.map((liveClass) => <tr key={liveClass.id}>
            <td><strong>{liveClass.title}</strong><small>{liveClass.duration_minutes} minutes · {liveClass.public_intro ? "Free public introduction" : "Enrolled students"}</small>{liveClass.public_intro && <><small>{guestNamesByClass.get(liveClass.id)?.length || 0} guest attendees: {(guestNamesByClass.get(liveClass.id) || []).join(", ") || "No guests yet"}</small><small><Link className="live-action-link" href={"https://trovio-academy.vercel.app/intro/" + liveClass.id}>Share public guest link ↗</Link></small></>}</td>
            <td>{courseNames.get(liveClass.course_id) || "Course"}</td>
            <td>{new Date(liveClass.scheduled_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: liveClass.time_zone })} {liveClass.time_zone}</td>
            <td><span className={"admin-status live-status-" + liveClass.status}>{liveClass.status}</span></td>
            <td><span className={"admin-status recording-status-" + liveClass.recording_status}>{liveClass.recording_status || "not started"}</span>{liveClass.recording_error && <small>{liveClass.recording_error}</small>}</td>
            <td className="live-action-cell">
              {liveClass.status !== "ended" && liveClass.status !== "cancelled" && <Link className="live-action-link" href={"/live/" + liveClass.id}>Open room</Link>}
              {liveClass.status === "scheduled" && <form action={updateLiveClassStatus}><input type="hidden" name="class_id" value={liveClass.id}/><input type="hidden" name="status" value="live"/><button className="live-mini-button" type="submit">Start</button></form>}
              {liveClass.status === "live" && <form action={updateLiveClassStatus}><input type="hidden" name="class_id" value={liveClass.id}/><input type="hidden" name="status" value="ended"/><button className="live-mini-button live-end-button" type="submit">End</button></form>}
              {liveClass.status === "scheduled" && <form action={updateLiveClassStatus}><input type="hidden" name="class_id" value={liveClass.id}/><input type="hidden" name="status" value="cancelled"/><button className="live-cancel-button" type="submit">Cancel</button></form>}
            </td>
          </tr>)}</tbody>
        </table></div>}
      </section>
    </section>
    <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
