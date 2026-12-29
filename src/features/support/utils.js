// Parts of the CRM a request can be about. `paths` are route prefixes used to
// guess the part from the page the person was on before opening Support.
export const MODULES = [
  { value: "dashboard", label: "Dashboards", paths: ["/company-dashboard", "/department-dashboard", "/employee-dashboard", "/hr-dashboard", "/lead-dashboard", "/reporter-dashboard", "/cost-dashboard", "/digital-dashboard", "/leaderboard"] },
  { value: "tasks", label: "Tasks & board", paths: ["/my-tasks", "/company-tasks", "/tasks", "/today-tasks", "/my-subtasks", "/board", "/task-on-review", "/task-on-publish", "/workload", "/timer", "/task-requests", "/daily-reports"] },
  { value: "clients", label: "Clients & projects", paths: ["/projects", "/my-projects", "/client-review", "/project-analytics"] },
  { value: "leads", label: "Leads & calls", paths: ["/leads", "/my-calls"] },
  { value: "campaigns", label: "Campaigns", paths: ["/campaigns"] },
  { value: "calendar", label: "Calendar & events", paths: ["/calender", "/events", "/meetings"] },
  { value: "attendance", label: "Attendance", paths: ["/attendance"] },
  { value: "leave", label: "Leave", paths: ["/vacations"] },
  { value: "issues", label: "Issues & complaints", paths: ["/tickets"] },
  { value: "accounts", label: "Accounts & payslips", paths: ["/accounts", "/my-payslips", "/my-expenses"] },
  { value: "hr", label: "HR & hiring", paths: ["/hr", "/interviews"] },
  { value: "academy", label: "Academy", paths: ["/academy"] },
  { value: "websites", label: "Websites", paths: ["/website"] },
  { value: "employees", label: "Employees", paths: ["/employees", "/employee"] },
  { value: "messenger", label: "Messenger", paths: ["/messenger"] },
  { value: "notifications", label: "Notifications", paths: ["/notifications"] },
  { value: "settings", label: "Settings", paths: ["/settings"] },
  { value: "mobile", label: "Mobile / installed app", paths: [] },
  { value: "other", label: "Something else", paths: [] },
];

export const moduleLabel = (value) => MODULES.find((m) => m.value === value)?.label || "Something else";

/** Best guess of the part of the CRM a path belongs to. */
export const moduleForPath = (path = "") => {
  const clean = String(path).split("?")[0];
  if (clean === "/" || clean === "") return "dashboard";
  let best = null;
  for (const m of MODULES) {
    for (const p of m.paths) {
      if ((clean === p || clean.startsWith(`${p}/`)) && (!best || p.length > best.len)) best = { value: m.value, len: p.length };
    }
  }
  return best?.value || "other";
};

export const TYPE_META = {
  bug: {
    label: "Bug",
    long: "Bug report",
    badge: "bg-rose-50 text-rose-600 border-rose-100",
    vote: "Me too",
    voted: "You have this too",
  },
  feature: {
    label: "Feature",
    long: "Feature request",
    badge: "bg-violet-50 text-violet-600 border-violet-100",
    vote: "Upvote",
    voted: "Upvoted",
  },
};

export const STATUS_META = {
  open: { label: "Open", badge: "bg-blue-50 text-blue-600 border-blue-100" },
  planned: { label: "Planned", badge: "bg-indigo-50 text-indigo-600 border-indigo-100" },
  in_progress: { label: "In progress", badge: "bg-amber-50 text-amber-600 border-amber-100" },
  resolved: { label: "Done", badge: "bg-emerald-50 text-emerald-600 border-emerald-100" },
  closed: { label: "Closed", badge: "bg-slate-100 text-slate-500 border-slate-200" },
};
export const STATUS_ORDER = ["open", "planned", "in_progress", "resolved", "closed"];
export const ACTIVE_STATUSES = ["open", "planned", "in_progress"];

export const CLOSE_REASONS = [
  { value: "wont_do", label: "Won't do" },
  { value: "duplicate", label: "Duplicate" },
  { value: "cant_reproduce", label: "Can't reproduce" },
  { value: "works_as_intended", label: "Works as intended" },
  { value: "other", label: "Other" },
];
export const closeReasonLabel = (value) =>
  value === "withdrawn" ? "Withdrawn" : CLOSE_REASONS.find((r) => r.value === value)?.label || "";

// One scale, worded for what each type means to the person raising it
export const IMPACT = {
  bug: [
    { value: "low", label: "Minor", hint: "Looks wrong, but I can work" },
    { value: "medium", label: "Annoying", hint: "Slows me down" },
    { value: "high", label: "Blocking me", hint: "I can't finish my work" },
    { value: "critical", label: "Blocking everyone", hint: "Data lost or wrong, or the CRM is down" },
  ],
  feature: [
    { value: "low", label: "Nice to have", hint: "Would be pleasant" },
    { value: "medium", label: "Useful", hint: "Saves real time" },
    { value: "high", label: "Important", hint: "We work around it every day" },
    { value: "critical", label: "Must have", hint: "We can't do the job without it" },
  ],
};
export const impactLabel = (type, value) => IMPACT[type]?.find((i) => i.value === value)?.label || value;
export const IMPACT_BADGE = {
  low: "bg-slate-50 text-slate-500 border-slate-200",
  medium: "bg-blue-50 text-blue-600 border-blue-100",
  high: "bg-amber-50 text-amber-600 border-amber-100",
  critical: "bg-red-50 text-red-600 border-red-100",
};

export const FREQUENCIES = [
  { value: "always", label: "Every time" },
  { value: "sometimes", label: "Sometimes" },
  { value: "once", label: "Happened once" },
];

export const requestNumber = (r) => r?.number || (r?.seq ? `SUP-${String(r.seq).padStart(4, "0")}` : "");

export const personName = (p) => `${p?.firstName || ""} ${p?.lastName || ""}`.trim() || "Someone";

export const formatBytes = (n = 0) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`;

export const formatDuration = (sec = 0) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_FILES = 8;
export const MAX_RECORDING_SEC = 180;
export const MAX_VOICE_SEC = 180;
