import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { markAnnouncementRead } from "./actions";

const categoryLabels: Record<string, string> = {
  general: "General update", class: "Live class", exam: "Exam", assignment: "Assignment", result: "Result",
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const [{ data: announcements }, { data: receipts }] = await Promise.all([
    supabase.from("announcements").select("id,title,body,category,action_url,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("announcement_reads").select("announcement_id").eq("student_id", userId),
  ]);
  const readIds = new Set((receipts ?? []).map((receipt) => receipt.announcement_id));
  const unreadCount = (announcements ?? []).filter((item) => !readIds.has(item.id)).length;

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><Link href="/dashboard/live-classes">Live classes</Link><Link href="/dashboard/certificates">Certificates</Link></div>
      </header>
      <section className="dashboard-panel">
        <p className="eyebrow">YOUR LEARNING SPACE</p>
        <h1>Notifications</h1>
        <p className="dashboard-intro">{unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"} from TROVIO Academy.` : "You’re all caught up with the latest academy updates."}</p>
        {!announcements?.length ? (
          <div className="dashboard-empty" style={{marginTop:28}}><span className="dashboard-empty-icon">✳</span><h2>No announcements yet.</h2><p>New class schedules, exams and academy updates will appear here.</p><Link className="button button-green" href="/dashboard">Back to dashboard <span>↗</span></Link></div>
        ) : (
          <div style={{display:"grid",gap:14,marginTop:28}}>
            {announcements.map((item) => {
              const isRead = readIds.has(item.id);
              return <article key={item.id} style={{background:"#fff",border:"1px solid #e4e9e3",borderRadius:16,padding:"20px 22px",boxShadow:"0 8px 24px rgba(24,49,34,.04)"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
                  <span className="eyebrow" style={{margin:0}}>{categoryLabels[item.category] || "Academy update"}</span>
                  <span style={{fontSize:12,fontWeight:700,color:isRead?"#778178":"#24583b"}}>{isRead ? "READ" : "● NEW"}</span>
                </div>
                <h2 style={{fontSize:21,margin:"12px 0 8px",color:"#20372b"}}>{item.title}</h2>
                <p style={{whiteSpace:"pre-wrap",lineHeight:1.7,color:"#59645d",margin:0}}>{item.body}</p>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginTop:18}}>
                  <small style={{color:"#7a857c"}}>{new Date(item.created_at).toLocaleString("en-GB")}</small>
                  <div style={{display:"flex",gap:14,alignItems:"center"}}>
                    {item.action_url && <Link className="text-link" href={item.action_url}>Open details →</Link>}
                    {!isRead && <form action={markAnnouncementRead}><input type="hidden" name="announcement_id" value={item.id}/><button type="submit" style={{border:0,background:"transparent",color:"#24583b",fontWeight:700,cursor:"pointer"}}>Mark as read</button></form>}
                  </div>
                </div>
              </article>;
            })}
          </div>
        )}
      </section>
    </main>
  );
}
