import Link from "next/link";
import LogoutButton from "./logout-button";

const links = [
  { href: "/dashboard", label: "Overview", icon: "⌂" },
  { href: "/dashboard#my-courses", label: "My learning", icon: "▤" },
  { href: "/dashboard/live-classes", label: "Live classes", icon: "◉" },
  { href: "/dashboard/recorded-classes", label: "Recordings", icon: "▶" },
  { href: "/dashboard/certificates", label: "Certificates", icon: "◇" },
  { href: "/dashboard/notifications", label: "Notifications", icon: "◎" },
];

export default function StudentSidebar() {
  return (
    <aside className="academy-student-sidebar" aria-label="Student workspace navigation">
      <Link className="academy-sidebar-brand" href="/">
        <span className="brand-mark">T</span>
        <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
      </Link>
      <p className="academy-student-nav-label">MY LEARNING SPACE</p>
      <nav className="academy-student-nav">
        {links.map((item) => (
          <Link key={item.href} href={item.href} className="academy-student-link">
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </Link>
        ))}
      </nav>
      <div className="academy-student-sidebar-bottom">
        <Link href="/" className="academy-student-home">← Academy website</Link>
        <LogoutButton />
      </div>
    </aside>
  );
}
