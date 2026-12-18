export const STAFF_ROLE_OPTIONS = [
  { id: "hr_manager", label: "HR Manager", description: "Staff applications and staff records", href: "/admin/staff" },
  { id: "student_support", label: "Student Support", description: "Student records and enrolment support", href: "/admin/students" },
  { id: "instructor", label: "Instructor", description: "Assigned courses, lessons and live classes", href: "/staff/instructor" },
  { id: "exam_manager", label: "Exam Manager", description: "Exams, assignments and assessments", href: "/staff/exams" },
  { id: "certificate_manager", label: "Certificate Manager", description: "Review eligibility and issue certificates", href: "/admin/certificates" },
  { id: "announcement_manager", label: "Announcement Manager", description: "Create academy announcements", href: "/admin/announcements" },
  { id: "live_class_manager", label: "Live Class Manager", description: "Schedule and manage live classes", href: "/admin/live-classes" },
] as const;

export type StaffRoleId = typeof STAFF_ROLE_OPTIONS[number]["id"];

export function hasStaffRole(roles: string[] | null | undefined, role: StaffRoleId) {
  return Array.isArray(roles) && roles.includes(role);
}

export function canAccessStaffModule(roles: string[] | null | undefined, module: string) {
  const mapping: Record<string, StaffRoleId[]> = {
    people: ["hr_manager"],
    students: ["student_support"],
    teaching: ["instructor"],
    exams: ["exam_manager", "instructor"],
    certificates: ["certificate_manager"],
    announcements: ["announcement_manager"],
    live_classes: ["live_class_manager", "instructor"],
  };
  return (mapping[module] || []).some((role) => hasStaffRole(roles, role));
}
