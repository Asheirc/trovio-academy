import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "../dashboard/logout-button";
import { STAFF_ROLE_OPTIONS } from "@/lib/auth/staff-roles";

const ADMIN_LINKS = [
  { href: "/admin", label: "Courses", icon: "▦" },
  { href: "/admin/students", label: "Students", icon: "♙" },
  { href: "/admin/staff", label: "Staff", icon: "♧" },
  { href: "/staff/exams", label: "Exams", icon: "✎" },
  { href: "/admin/certificates", label: "Certificates", icon: "◇" },
  { href: "/admin/announcements", label: "Announcements", icon: "◉" },
  { href: "/admin/live-classes", label: "Live classes", icon: "◎" },
];

export default async function AdminSidebar() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase.from("profiles").select("role,staff_roles,staff_approval_status").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin" && profile?.role !== "staff") return null;

  const links = profile.role === "admin"
    ? ADMIN_LINKS
    : profile.staff_approval_status === "approved"
      ? STAFF_ROLE_OPTIONS.filter((role) => (profile.staff_roles ?? []).includes(role.id)).map((role) => ({ href: role.href, label: role.id === "hr_manager" ? "Staff" : role.label, icon: "•" }))
      : [];

  return (
    <aside className="academy-sidebar" aria-label="Academy workspace sidebar">
      <Link className="academy-sidebar-brand" href="/admin" aria-label="TROVIO Academy home">
        <span className="brand-mark">T</span>
        <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
      </Link>
      <div className="academy-sidebar-label"><span>WORKSPACE</span></div>
      <nav className="academy-sidebar-nav" aria-label="Academy navigation">
        {links.map((item) => <Link key={item.href} href={item.href} className="academy-sidebar-link" title={item.label}><span className="academy-sidebar-icon" aria-hidden="true">{item.icon}</span><span className="academy-sidebar-text">{item.label}</span></Link>)}
      </nav>
      <div className="academy-sidebar-bottom">
        <Link className="academy-sidebar-link" href="/dashboard" title="Student view"><span className="academy-sidebar-icon" aria-hidden="true">↗</span><span className="academy-sidebar-text">Student view</span></Link>
        <div className="academy-sidebar-logout"><span className="academy-sidebar-icon" aria-hidden="true">⇥</span><span className="academy-sidebar-text"><LogoutButton /></span></div>
      </div>
    </aside>
  );
}
