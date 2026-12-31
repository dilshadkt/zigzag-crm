const GREY = "bg-slate-100 text-slate-600";
const AMBER = "bg-amber-50 text-amber-700";
const GREEN = "bg-emerald-50 text-emerald-700";
const BLUE = "bg-[#ECF3FF] text-[#2f6fd6]";
const RED = "bg-red-50 text-red-600";

export const ITEM_STATUS = {
  draft: { label: "Draft", cls: GREY },
  review: { label: "Needs approval", cls: AMBER },
  rejected: { label: "Sent back", cls: RED },
  approved: { label: "Active", cls: GREEN },
  upcoming: { label: "Approved, starts later", cls: BLUE },
  archived: { label: "Archived", cls: GREY },
};
export const REVIEW_STATUS = {
  open: { label: "Open", cls: GREY },
  submitted: { label: "Sent", cls: BLUE },
  calibrated: { label: "Calibrated", cls: BLUE },
  locked: { label: "Locked", cls: GREEN },
};
export const ADJUSTMENT_STATUS = {
  pending: { label: "Pending", cls: AMBER },
  approved: { label: "Approved", cls: GREEN },
  rejected: { label: "Rejected", cls: RED },
  withdrawn: { label: "Withdrawn", cls: GREY },
  reversed: { label: "Reversed", cls: GREY },
};
export const LINE_STATUS = {
  scored: { label: "Counted", cls: GREEN },
  pending: { label: "Pending", cls: AMBER },
  na: { label: "Not applicable", cls: GREY },
};

export const MEASURES = { count: "Count", sum: "Sum of points", percent: "Percentage", amount: "Amount", time: "Time", rating: "Rating", passfail: "Pass / Fail" };
export const DIRECTIONS = { higher: "Higher is better", lower: "Lower is better", range: "Inside a range", zero: "Zero allowed" };
export const PERIODS = { monthly: "Monthly", weekly: "Weekly", daily: "Per working day" };
export const REVIEWERS = { head: "Department head", hr: "HR", agm: "AGM", admin: "Admin" };
export const UNITS = { "": "Any business unit", agency: "Agency", academy: "Academy" };
export const SCOPES = { self: "Their own work", department: "Their department's work", projects: "Clients they manage", company: "The whole company" };
export const ADJUSTMENT_TYPES = { points: "Raw points", metric: "A KPI's figure", exception: "Leave a record out" };
export const SOURCES = { daily_report: "Daily report", checklist: "Checklist", task: "Task or QC", review: "Review", attendance: "Attendance", other: "Other" };

export const thisMonth = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);
export const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const shiftMonth = (month, by) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
export const monthText = (month) => (month ? new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }) : "");
export const dateText = (value) => (value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");

const num = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
/** A figure with its unit: 95%, 4 / 5, 450. */
export const figure = (value, { measure, unit } = {}) => {
  if (value === null || value === undefined) return "–";
  if (measure === "percent") return `${num(value)}%`;
  if (measure === "passfail") return value > 0 ? "Pass" : "Fail";
  return `${num(value)}${unit ? ` ${unit}` : measure === "sum" ? " pts" : ""}`;
};
export const targetText = (m, target = m.target) => {
  if (m.measure === "passfail") return "Pass";
  if (m.direction === "zero") return "0";
  if (m.direction === "range") return m.rangeMin === null || m.rangeMin === undefined || m.rangeMax === null || m.rangeMax === undefined ? "Not set" : `${figure(m.rangeMin, m)} to ${figure(m.rangeMax, m)}`;
  if (m.direction === "lower" && m.bands?.length) return "Scoring bands";
  if (target === null || target === undefined) return "Not set";
  return `${m.direction === "lower" ? "up to " : ""}${figure(target, m)}`;
};

/**
 * The versions of each KPI, template or allocation as one row: what is in force
 * now, the open draft, and which of them to show.
 */
export const families = (docs = [], month = thisMonth()) => {
  const map = new Map();
  docs.forEach((d) => map.set(d.family, [...(map.get(d.family) || []), d]));
  return [...map.values()].map((all) => {
    const versions = [...all].sort((a, b) => b.version - a.version);
    const approved = versions.filter((v) => v.status === "approved").sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || b.version - a.version);
    const current = approved.find((v) => v.effectiveFrom <= month) || null;
    const draft = versions.find((v) => v.status !== "approved") || null;
    const upcoming = approved.find((v) => v.effectiveFrom > month) || null;
    const shown = draft || upcoming || current;
    const state = draft ? draft.status : upcoming ? "upcoming" : current?.archived ? "archived" : "approved";
    return { family: versions[0].family, versions, current, draft, upcoming, shown, state, name: shown.name };
  });
};
export const sumOf = (rows, pick) => Math.round(rows.reduce((n, r) => n + (Number(pick(r)) || 0), 0) * 100) / 100;
