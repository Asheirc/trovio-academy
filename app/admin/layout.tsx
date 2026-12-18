import "./admin.css";
import AdminSidebar from "./admin-sidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="academy-admin-layout">
      <AdminSidebar />
      <div className="academy-admin-main">{children}</div>
    </div>
  );
}
