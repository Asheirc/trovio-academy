import { requireModuleAccess } from "@/lib/auth/staff-access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../dashboard/logout-button";
import { createStaffAccount, reviewStaffApplication, assignStaffRoles } from "./actions";
import { STAFF_ROLE_OPTIONS } from "@/lib/auth/staff-roles";

type Props = { searchParams: Promise<{ created?: string; error?: string; reviewed?: string; roles?: string }> };

export default async function AdminStaffPage({ searchParams }: Props) {
  const { supabase: session, userId, isAdmin } = await requireModuleAccess("people");

  const admin = createAdminSupabaseClient();
  const [{ data: staff }, { data: authUsers }, { data: courses }, params] = await Promise.all([
    admin.from("profiles").select("id,full_name,created_at,staff_approval_status,staff_roles").eq("role", "staff").order("created_at", { ascending: false }),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("courses").select("id,title,instructor_id").order("title"),
    searchParams,
  ]);
  const staffList = staff ?? [];
  const pendingList = staffList.filter((member) => member.staff_approval_status === "pending");
  const emailById = new Map((authUsers.users ?? []).map((user) => [user.id, user.email || ""]));

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/students">Students</Link><Link href="/admin/staff">People Ops</Link><Link href="/dashboard">Student view</Link><LogoutButton /></div>
      </header>
      <section className="admin-content">
        <div className="admin-heading"><div><span className="admin-kicker">TROVIO ACADEMY · PEOPLE OPERATIONS</span><h1>Staff management</h1><p>Review staff applications and manage access to the academy workspace.</p></div></div>
        {params.created === "1" && <p className="admin-notice">Staff invitation sent successfully.</p>}
        {params.reviewed === "approved" && <p className="admin-notice">Staff application approved. Workspace access is now enabled.</p>}
        {params.reviewed === "rejected" && <p className="admin-notice">Staff application rejected. Workspace access remains blocked.</p>}
        {params.error && <p className="admin-error">The requested action could not be completed. Please refresh and try again.</p>}
        {params.roles === "updated" && <p className="admin-notice">Staff roles updated successfully.</p>}
        {params.error === "roles" && <p className="admin-error">Could not update roles. Only approved staff accounts can receive roles.</p>}
        <div className="admin-stats">
          <div><span>Total staff applications/accounts</span><strong>{staffList.length}</strong></div>
          <div><span>Pending approval</span><strong>{pendingList.length}</strong></div>
          <div><span>Approved staff</span><strong>{staffList.filter((m) => m.staff_approval_status === "approved").length}</strong></div>
        </div>
        <section className="admin-card live-list-card">
          <div className="admin-list-heading"><h2>Staff approval requests</h2><span>{pendingList.length} pending</span></div>
          {!pendingList.length ? <div className="admin-empty"><h3>No pending applications</h3><p>New staff applications will appear here after registration.</p></div> :
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Applicant</th><th>Email</th><th>Applied</th><th>Decision</th></tr></thead><tbody>
              {pendingList.map((member) => <tr key={member.id}><td><strong>{member.full_name || "Staff applicant"}</strong><small>{member.id.slice(0, 8)}</small></td><td>{emailById.get(member.id) || "Email unavailable"}</td><td>{new Date(member.created_at).toLocaleDateString("en-GB")}</td><td><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><form action={reviewStaffApplication}><input type="hidden" name="user_id" value={member.id}/>
<input type="hidden" name="decision" value="approved"/><button className="button button-green" type="submit">Approve</button></form><form action={reviewStaffApplication}><input type="hidden" name="user_id" value={member.id}/><input type="hidden" name="decision" value="rejected"/><button className="button" type="submit">Reject</button></form></div></td></tr>)}
            </tbody></table></div>}
        </section>
        <section className="admin-card admin-new-course">
          <div className="admin-list-heading"><h2>Existing staff accounts</h2><span>{staffList.length} total</span></div>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Staff member</th><th>Email</th><th>Status</th><th>Added</th></tr></thead><tbody>
            {staffList.map((member) => <tr key={member.id}><td><strong>{member.full_name || "Staff member"}</strong></td><td>{emailById.get(member.id) || "Email unavailable"}</td><td><span className="admin-status status-published">{member.staff_approval_status === "approved" ? "Approved" : member.staff_approval_status === "rejected" ? "Rejected" : "Pending"}</span></td><td>{new Date(member.created_at).toLocaleDateString("en-GB")}</td></tr>)}
          </tbody></table></div>
        </section>
        {isAdmin && <>
        <section className="admin-card admin-new-course">
          <div className="admin-list-heading"><h2>Assign staff roles</h2><span>Approved staff only</span></div>
          <p style={{marginBottom:18,color:"var(--muted)"}}>Select one or more roles for each approved staff member. Each role grants access only to its assigned academy module.</p>
          <div style={{display:"grid",gap:18}}>
            {staffList.filter((member) => member.staff_approval_status === "approved").map((member) => (
              <form key={member.id} action={assignStaffRoles} style={{padding:18,border:"1px solid var(--line)",borderRadius:12}}>
                <input type="hidden" name="user_id" value={member.id}/>
                {member.staff_roles?.includes("instructor") && <div style={{marginBottom:14}}><strong>Assigned courses</strong><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:8,marginTop:8}}>{(courses ?? []).map((course) => <label key={course.id} style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" name="course_ids" value={course.id} defaultChecked={course.instructor_id === member.id}/><span>{course.title}</span></label>)}</div></div>}
                <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginBottom:14}}>
                  <div><strong>{member.full_name || "Staff member"}</strong><small style={{display:"block",color:"var(--muted)"}}>{emailById.get(member.id) || "Email unavailable"}</small></div>
                  <button className="button button-green" type="submit">Save roles ↗</button>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:10}}>
                  {STAFF_ROLE_OPTIONS.map((role) => <label key={role.id} style={{display:"flex",gap:9,alignItems:"flex-start",padding:12,border:"1px solid var(--line)",borderRadius:8}}>
                    <input type="checkbox" name="staff_roles" value={role.id} defaultChecked={(member.staff_roles ?? []).includes(role.id)} style={{marginTop:3}}/>
                    <span><strong>{role.label}</strong><small style={{display:"block",color:"var(--muted)"}}>{role.description}</small></span>
                  </label>)}
                </div>
              </form>
            ))}
            {!staffList.some((member) => member.staff_approval_status === "approved") && <div className="admin-empty"><p>Approve a staff application first to assign roles.</p></div>}
          </div>
        </section>
        <section className="admin-card admin-new-course">
          <div className="admin-list-heading"><h2>Admin-created staff account</h2><span>Optional</span></div>
          <form action={createStaffAccount}>
            <div className="admin-form-grid">
              <label className="admin-field">Full name<input name="full_name" type="text" required minLength={2} maxLength={100} placeholder="Staff member name"/></label>
              <label className="admin-field">Email address<input name="email" type="email" required placeholder="staff@example.com"/></label>
            </div>
            <div className="admin-form-footer"><p>This creates an approved staff account and sends a password setup email. Admin access is never granted.</p><button className="button button-green" type="submit">Invite staff ↗</button></div>
          </form>
        </section>
        </>}

      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
