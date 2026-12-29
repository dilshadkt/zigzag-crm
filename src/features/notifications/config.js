import {
  FiAlertTriangle,
  FiBell,
  FiBriefcase,
  FiCalendar,
  FiCheckSquare,
  FiClock,
  FiCreditCard,
  FiEdit3,
  FiFileText,
  FiFolder,
  FiLifeBuoy,
  FiMessageCircle,
  FiMessageSquare,
  FiTrendingUp,
  FiUserCheck,
  FiVideo,
} from "react-icons/fi";

/**
 * Tabs of the bell panel. Same list as crm-api services/notifications/categories.js:
 * the server filters and counts by it.
 */
export const CATEGORIES = [
  { key: "all", label: "All" },
  { key: "tasks", label: "Tasks" },
  { key: "hr", label: "HR" },
  { key: "messages", label: "Chat" },
  { key: "projects", label: "Projects" },
  { key: "alerts", label: "Alerts" },
];

/** Icon, colour and a short label for each notification type. */
export const TYPE_META = {
  task_assigned: { icon: FiCheckSquare, tone: "bg-blue-100 text-blue-600", label: "New task", plural: "new tasks" },
  task_updated: { icon: FiEdit3, tone: "bg-purple-100 text-purple-600", label: "Task update", plural: "task updates" },
  deadline_reminder: { icon: FiClock, tone: "bg-red-100 text-red-600", label: "Deadline reminder", plural: "deadline reminders" },
  project_deadline_reminder: { icon: FiClock, tone: "bg-red-100 text-red-600", label: "Project deadline", plural: "project deadlines" },
  shoot_pending: { icon: FiVideo, tone: "bg-red-100 text-red-600", label: "Shoot alert", plural: "shoot alerts" },
  comment: { icon: FiMessageCircle, tone: "bg-indigo-100 text-indigo-600", label: "Comment", plural: "comments" },
  schedule_changed: { icon: FiCalendar, tone: "bg-indigo-100 text-indigo-600", label: "Schedule change", plural: "schedule changes" },
  daily_report: { icon: FiFileText, tone: "bg-blue-100 text-blue-600", label: "Daily report", plural: "daily report messages" },
  task_request: { icon: FiCheckSquare, tone: "bg-amber-100 text-amber-600", label: "Task request", plural: "task requests" },
  task_request_reviewed: { icon: FiCheckSquare, tone: "bg-green-100 text-green-600", label: "Task request", plural: "task request replies" },
  message: { icon: FiMessageSquare, tone: "bg-green-100 text-green-600", label: "Message", plural: "messages" },
  meeting: { icon: FiVideo, tone: "bg-blue-100 text-blue-600", label: "Meeting", plural: "meetings" },
  project_update: { icon: FiFolder, tone: "bg-yellow-100 text-yellow-600", label: "Project update", plural: "project updates" },
  proposal_response: { icon: FiBriefcase, tone: "bg-yellow-100 text-yellow-600", label: "Proposal", plural: "proposal replies" },
  hr: { icon: FiUserCheck, tone: "bg-sky-100 text-sky-600", label: "HR", plural: "HR updates" },
  overtime_request: { icon: FiClock, tone: "bg-violet-100 text-violet-600", label: "Overtime request", plural: "overtime requests" },
  overtime_reviewed: { icon: FiClock, tone: "bg-violet-100 text-violet-600", label: "Overtime", plural: "overtime replies" },
  leave_conflict: { icon: FiCalendar, tone: "bg-rose-100 text-rose-600", label: "Leave clash", plural: "leave clashes" },
  medical_document: { icon: FiCalendar, tone: "bg-rose-100 text-rose-600", label: "Medical document", plural: "medical documents" },
  payslip_ready: { icon: FiCreditCard, tone: "bg-green-100 text-green-600", label: "Payslip", plural: "payslips" },
  expense_request: { icon: FiCreditCard, tone: "bg-amber-100 text-amber-600", label: "Expense request", plural: "expense requests" },
  expense_reviewed: { icon: FiCreditCard, tone: "bg-green-100 text-green-600", label: "Expense", plural: "expense replies" },
  ticket_assigned: { icon: FiAlertTriangle, tone: "bg-orange-100 text-orange-600", label: "Issue assigned", plural: "issues assigned" },
  ticket_mentioned: { icon: FiAlertTriangle, tone: "bg-violet-100 text-violet-600", label: "Issue mention", plural: "issue mentions" },
  ticket_comment: { icon: FiAlertTriangle, tone: "bg-teal-100 text-teal-600", label: "Issue comment", plural: "issue comments" },
  support: { icon: FiLifeBuoy, tone: "bg-blue-100 text-blue-600", label: "Support", plural: "support updates" },
  digital_alert: { icon: FiTrendingUp, tone: "bg-red-100 text-red-600", label: "Marketing alert", plural: "marketing alerts" },
};

const FALLBACK_META = { icon: FiBell, tone: "bg-gray-100 text-gray-600", label: "Notification", plural: "notifications" };
export const metaFor = (type) => TYPE_META[type] || FALLBACK_META;

/** The person who caused it, when the notification carries their photo. */
export const avatarOf = (n) =>
  n?.data?.senderImage ||
  n?.data?.assignedBy?.profileImage ||
  n?.data?.updatedBy?.profileImage ||
  n?.data?.submittedBy?.profileImage ||
  n?.data?.approvedBy?.profileImage ||
  n?.createdBy?.profileImage ||
  "";

// Automatic, repetitive types: three or more on one day fold into one row
const FOLD_TYPES = new Set(["deadline_reminder", "project_deadline_reminder", "task_updated", "project_update", "digital_alert", "shoot_pending"]);
const FOLD_MIN = 3;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function dayLabel(date, now = new Date()) {
  const d = new Date(date);
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
}

/**
 * Notifications (newest first) -> sections by day, each a list of rows:
 * { kind: "single", item } or { kind: "group", type, items } where repetitive
 * types with 3+ on the same day are folded together at the newest one's place.
 */
export function groupFeed(notifications, now = new Date()) {
  const sections = [];
  for (const n of notifications || []) {
    const label = dayLabel(n.createdAt, now);
    let section = sections[sections.length - 1];
    if (!section || section.label !== label) {
      section = { label, items: [] };
      sections.push(section);
    }
    section.items.push(n);
  }
  return sections.map((section) => {
    const counts = {};
    for (const n of section.items) if (FOLD_TYPES.has(n.type)) counts[n.type] = (counts[n.type] || 0) + 1;
    const rows = [];
    const groups = {};
    for (const n of section.items) {
      if (FOLD_TYPES.has(n.type) && counts[n.type] >= FOLD_MIN) {
        if (!groups[n.type]) {
          groups[n.type] = { kind: "group", key: `${section.label}-${n.type}`, type: n.type, items: [] };
          rows.push(groups[n.type]);
        }
        groups[n.type].items.push(n);
      } else {
        rows.push({ kind: "single", key: n._id, item: n });
      }
    }
    return { label: section.label, rows };
  });
}

export function timeAgo(dateString, now = new Date()) {
  const date = new Date(dateString);
  const minutes = Math.floor((now - date) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}
