import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "../dashboard/logout-button";

export default async function StaffPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("full_name,role,staff_approval_status").eq("id", userId).maybeSingle();
  if (profile?.role === "admin") redirect("/admin");
  if (profile?.role !== "staff") redirect("/dashboard");

  const pending = profile.staff_approval_status === "pending";
  const rejected = profile.staff_approval_status === "rejected";
  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <div className="dashboard-top-actions"><span>People Operations</span><LogoutButton /></div>
      </header>
      <section className="dashboard-panel">
        <p className="eyebrow">TROVIO ACADEMY · PEOPLE OPERATIONS</p>
        <h1>{pending ? "Application under review." : rejected ? "Application not approved." : `Welcome${profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}.`}</h1>
        {pending ? (
          <div className="dashboard-empty"><span className="dashboard-empty-icon">◷</span><h2>Pending admin approval</h2><p>Your email is registered and your staff application is waiting for an administrator to review it. Staff workspace access will be enabled after approval.</p></div>
        ) : rejected ? (
          <div className="dashboard-empty"><span className="dashboard-empty-icon">!</span><h2>Staff access was not approved</h2><p>Your application was not approved. Please contact the Academy administrator if you need more information.</p></div>
        ) : (
          <><p className="dashboard-intro">Your staff account is active. This is your People Operations workspace.</p><div className="dashboard-empty"><span className="dashboard-empty-icon">✳</span><h2>People Operations</h2><p>Your account has limited Staff access. Admin-only course, student, certificate and academy settings remain restricted.</p></div></>
        )}
      </section>
      <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
