import { FiAward, FiBookOpen, FiCalendar, FiClipboard, FiCreditCard, FiEdit3, FiHome, FiStar, FiSun, FiUser } from "react-icons/fi";

// Shaped like the CRM's SIDE_MENU so SidebarMenuItem can render it
export const PORTAL_MENU = [
  { title: "Dashboard", icon: FiHome, path: "/student" },
  { title: "My Course", icon: FiBookOpen, path: "/student/course" },
  { title: "Tasks", icon: FiClipboard, path: "/student/tasks" },
  { title: "Exams", icon: FiEdit3, path: "/student/exams" },
  { title: "Attendance", icon: FiCalendar, path: "/student/attendance" },
  { title: "Leave", icon: FiSun, path: "/student/leave" },
  { title: "Feedback", icon: FiStar, path: "/student/feedback" },
  { title: "Fees", icon: FiCreditCard, path: "/student/fees" },
  { title: "Certificate", icon: FiAward, path: "/student/certificate" },
  { title: "My Profile", icon: FiUser, path: "/student/profile" },
];
