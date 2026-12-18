import "../admin/admin.css";
import AdminSidebar from "../admin/admin-sidebar";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="academy-admin-layout academy-staff-layout">
      <AdminSidebar />
      <div className="academy-admin-main">{children}</div>
    </div>
  );
}
