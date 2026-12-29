import { fmtMoney } from "../../accounts/utils/format";
import { dayText } from "../utils";

export const FREQUENCY = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", quarterly: "Every 3 months" };
export const AUDIENCE = { department: "Each department head", company: "Management, one for the company", person: "Each staff member chosen below" };
export const KIND = { decision: "Decision", action: "Action", capa: "Corrective action (CAPA)" };
export const SENT_STATUS = {
  submitted: { label: "Sent", cls: "bg-blue-50 text-blue-700" },
  clarification: { label: "Question asked", cls: "bg-amber-50 text-amber-700" },
  reviewed: { label: "Reviewed", cls: "bg-emerald-50 text-emerald-700" },
  acknowledged: { label: "Acknowledged", cls: "bg-emerald-50 text-emerald-700" },
  action_open: { label: "Action open", cls: "bg-orange-50 text-orange-700" },
  resolved: { label: "Resolved", cls: "bg-emerald-50 text-emerald-700" },
};
export const periodText = (frequency, from, to) => {
  if (frequency === "daily") return dayText(from);
  if (frequency === "weekly") return `${dayText(from)} to ${dayText(to)}`;
  const month = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  return frequency === "monthly" ? month(from) : `${month(from)} to ${month(to)}`;
};
export const valueText = (value, unit) => {
  if (value === null || value === undefined) return "No data";
  if (unit === "percent") return `${value}%`;
  if (unit === "hours") return `${value} h`;
  if (unit === "money") return fmtMoney(value);
  return Number(value).toLocaleString("en-IN");
};
export const answerText = (field, value) => (field.type === "yesno" ? { yes: "Yes", no: "No" }[value] || "" : value || "");

/** One sent version as blocks for print, and as rows for a spreadsheet. */
export const reportBlocks = (version) => [
  ...(version.fields || []).map((f) => ({ heading: f.label, text: answerText(f, version.answers?.[f.key]) || "Not answered" })),
  ...(version.evidence?.length ? [{ heading: "Proof", text: version.evidence.join("\n") }] : []),
  ...(version.figures || []).filter((s) => !s.hidden).flatMap((s) => [
    { heading: s.label, text: s.note, table: [["Figure", "This period", "Period before"], ...s.metrics.map((m) => [m.label, valueText(m.value, m.unit), m.previous === undefined ? "" : valueText(m.previous, m.unit)])] },
    ...s.tables.map((t) => ({ heading: `${s.label}: ${t.title}`, table: [t.columns, ...t.rows] })),
  ]),
];
export const reportRows = (title, version) =>
  reportBlocks(version).reduce((rows, b) => [...rows, [], [b.heading], ...(b.text ? [[b.text]] : []), ...(b.table || [])], [[title]]);
