import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publishAnnouncement } from "./actions";

type Props = { searchParams: Promise<{ sent?: string; error?: string }> };

export default async function AnnouncementsAdminPage({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const [{ data: announcements }, params] = await Promise.all([
    supabase.from("announcements").select("id,title,body,category,created_at").order("created_at", { ascending: false }).limit(30),
    searchParams,
  ]);

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/admin"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/students">Students</Link><Link href="/admin/certificates">Certificates</Link><Link href="/dashboard">Student view</Link></div>
      </header>
      <section className="admin-content">
        <div className="admin-heading">
          <div><span className="admin-kicker">STUDENT COMMUNICATION</span><h1>Announcements</h1><p>Publish academy updates and important reminders for every student.</p></div>
        </div>
        {params.sent === "1" && <p className="admin-notice">Announcement published. It is now available in student notifications.</p>}
        {params.error && <p className="admin-notice" role="alert">Could not publish. Please check the details and try again.</p>}
        <section className="admin-card" style={{ maxWidth: 760, marginBottom: 24 }}>
          <div className="admin-list-heading"><h2>New announcement</h2><span>All students</span></div>
          <form action={publishAnnouncement} style={{ display: "grid", gap: 14, padding: 22 }}>
            <label style={{ display: "grid", gap: 7, fontWeight: 650 }}>Title<input name="title" required minLength={3} maxLength={160} placeholder="e.g. New live class scheduled" style={fieldStyle}/></label>
            <label style={{ display: "grid", gap: 7, fontWeight: 650 }}>Category<select name="category" defaultValue="general" style={fieldStyle}><option value="general">General update</option><option value="class">Live class</option><option value="exam">Exam</option><option value="assignment">Assignment</option><option value="result">Result published</option></select></label>
            <label style={{ display: "grid", gap: 7, fontWeight: 650 }}>Message<textarea name="body" required maxLength={5000} rows={5} placeholder="Write the announcement for students..." style={{...fieldStyle, resize:"vertical"}}/></label>
            <label style={{ display: "grid", gap: 7, fontWeight: 650 }}>Optional internal link<input name="action_url" placeholder="/dashboard/live-classes" style={fieldStyle}/><small style={{color:"#68736c",fontWeight:400}}>Use a page path from this Academy, beginning with /.</small></label>
            <button className="button button-green" type="submit" style={{ justifySelf:"start", border:0, cursor:"pointer" }}>Publish to students <span>↗</span></button>
          </form>
        </section>
        <section className="admin-card">
          <div className="admin-list-heading"><h2>Recent announcements</h2><span>{announcements?.length ?? 0} published</span></div>
          {!announcements?.length ? <div className="admin-empty"><h3>No announcements yet</h3><p>Your published updates will appear here.</p></div> : (
            <div style={{display:"grid"}}>
              {announcements.map((item) => <article key={item.id} style={{padding:"18px 22px",borderTop:"1px solid #e8ece7"}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{item.title}</strong><small style={{color:"#68736c"}}>{item.category.toUpperCase()} · {new Date(item.created_at).toLocaleString("en-GB")}</small></div><p style={{color:"#59645d",whiteSpace:"pre-wrap",margin:"8px 0 0"}}>{item.body}</p></article>)}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

const fieldStyle: React.CSSProperties = { width:"100%", padding:"12px 14px", border:"1px solid #d9e0d9", borderRadius:10, background:"#fff", color:"#20372b", font:"inherit" };
