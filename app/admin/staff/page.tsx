import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import LogoutButton from "../../dashboard/logout-button";
import { createStaffAccount } from "./actions";

type Props = { searchParams: Promise<{ created?: string; error?: string }> };

export default async function AdminStaffPage({ searchParams }: Props) {
  const session = await createClient();
  const { data: claims } = await session.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await session.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const admin = createAdminSupabaseClient();
  const [{ data: staff }, { data: authUsers }, params] = await Promise.all([
    admin.from("profiles").select("id,full_name,created_at").eq("role", "staff").order("created_at", { ascending: false }),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    searchParams,
  ]);
  const emailById = new Map((authUsers.data?.users ?? []).map((user) => [user.id, user.email || ""]));
  const staffList = staff ?? [];

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="admin-top-actions"><Link href="/admin">Courses</Link><Link href="/admin/students">Students</Link><Link href="/admin/staff">People Ops</Link><Link href="/dashboard">Student view</Link><LogoutButton /></div>
      </header>
      <section className="admin-content">
        <div className="admin-heading">
          <div><span className="admin-kicker">TROVIO ACADEMY · PEOPLE OPERATIONS</span><h1>Staff management</h1><p>Create staff accounts and manage access to the academy workspace.</p></div>
        </div>
        {params.created === "1" && <p className="admin-notice">Staff invitation sent. They can set their password using the email link.</p>}
        {params.error === "details" && <p className="admin-error">Enter a valid full name and email address.</p>}
        {params.error === "exists" && <p className="admin-error">An account already exists with this email address.</p>}
        {params.error === "lookup" && <p className="admin-error">Could not verify existing accounts. Please try again.</p>}
        {params.error === "invite" && <p className="admin-error">Could not send the staff invitation. Check the email and try again.</p>}
        {params.error === "profile" && <p className="admin-error">The staff profile could not be created. The invitation was cancelled; please try again.</p>}
        <div className="admin-stats">
          <div><span>Total staff</span><strong>{staffList.length}</strong></div>
          <div><span>Department</span><strong style={{fontSize:20}}>People Ops</strong></div>
          <div><span>Access level</span><strong style={{fontSize:20}}>Staff</strong></div>
        </div>
        <section className="admin-card admin-new-course">
          <div className="admin-list-heading"><h2>Create a staff account</h2><span>Admin only</span></div>
          <form action={createStaffAccount}>
            <div className="admin-form-grid">
              <label className="admin-field">Full name<input name="full_name" type="text" required minLength={2} maxLength={100} placeholder="Staff member name"/></label>
              <label className="admin-field">Email address<input name="email" type="email" required placeholder="staff@example.com"/></label>
            </div>
            <div className="admin-form-footer">
              <p>An invitation email will be sent. The staff member creates their own password. Admin access is never granted.</p>
              <button className="button button-green" type="submit">Create staff account ↗</button>
            </div>
          </form>
        </section>
        <section className="admin-card live-list-card">
          <div className="admin-list-heading"><h2>People Operations team</h2><span>{staffList.length} staff accounts</span></div>
          {!staffList.length ? <div className="admin-empty"><h3>No staff accounts yet</h3><p>Create the first staff account using the form above.</p></div> :
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Staff member</th><th>Email</th><th>Department</th><th>Access</th><th>Added</th></tr></thead><tbody>
              {staffList.map((member) => {
                const email = emailById.get(member.id) || "Email unavailable";
                const authUser = authUsers.data?.users.find((user) => user.id === member.id);
                return <tr key={member.id}><td><strong>{member.full_name || "Staff member"}</strong><small>{member.id.slice(0, 8)}</small></td><td>{email}</td><td>People Operations</td><td><span className="admin-status status-published">{authUser?.email_confirmed_at ? "Active staff" : "Invite pending"}</span></td><td>{new Date(member.created_at).toLocaleDateString("en-GB")}</td></tr>;
              })}
            </tbody></table></div>}
        </section>
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
