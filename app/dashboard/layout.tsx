import StudentSidebar from "./student-sidebar";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="academy-student-layout">
      <StudentSidebar />
      <div className="academy-student-main">{children}</div>
    </div>
  );
}
