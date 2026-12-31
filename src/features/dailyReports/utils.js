import { dayText } from "../taskRequests/utils";

export { dayText, idOf, minutesText, taskPath } from "../taskRequests/utils";

export const REPORT_STATUS = {
  submitted: { label: "Sent", cls: "bg-blue-50 text-blue-700" },
  acknowledged: { label: "Received", cls: "bg-blue-50 text-blue-700" },
  clarification: { label: "Question asked", cls: "bg-amber-50 text-amber-700" },
  reviewed: { label: "Reviewed", cls: "bg-emerald-50 text-emerald-700" },
  action_open: { label: "Action open", cls: "bg-orange-50 text-orange-700" },
  resolved: { label: "Resolved", cls: "bg-emerald-50 text-emerald-700" },
  draft: { label: "Not sent", cls: "bg-red-50 text-red-700" },
};

export const PERSON_STATE = {
  sent: { label: "Sent", cls: "bg-emerald-50 text-emerald-700" },
  late: { label: "Sent late", cls: "bg-amber-50 text-amber-700" },
  missing: { label: "Not sent", cls: "bg-red-50 text-red-700" },
  working: { label: "Still working", cls: "bg-blue-50 text-blue-700" },
  leave: { label: "On leave", cls: "bg-slate-100 text-slate-600" },
  on_duty: { label: "On duty", cls: "bg-amber-50 text-amber-700" },
  remote: { label: "Remote work", cls: "bg-violet-50 text-violet-700" },
  off: { label: "Day off", cls: "bg-slate-100 text-slate-600" },
  not_in: { label: "Not clocked in", cls: "bg-slate-100 text-slate-600" },
  absent: { label: "No attendance", cls: "bg-slate-100 text-slate-600" },
  none: { label: "No report", cls: "bg-slate-100 text-slate-600" },
};

export const ROW_STATE = {
  open: { label: "To decide", cls: "bg-amber-50 text-amber-700" },
  applying: { label: "Being saved", cls: "bg-amber-50 text-amber-700" },
  clarify: { label: "Waiting for answer", cls: "bg-blue-50 text-blue-700" },
  escalated: { label: "With management", cls: "bg-purple-50 text-purple-700" },
  action: { label: "Action open", cls: "bg-orange-50 text-orange-700" },
  closed: { label: "Decided", cls: "bg-emerald-50 text-emerald-700" },
};

export const KIND_TEXT = { pending: "Not finished", rework: "Re-work not finished", moved: "Moved to a later date" };

export const DECISIONS = [
  { type: "accept", label: "Accept the reason", note: "Your remark" },
  { type: "clarify", label: "Ask a question", note: "Your question" },
  { type: "reschedule", label: "Give a new date", note: "Why the date changes" },
  { type: "reassign", label: "Give to someone else", note: "Why it is given to someone else" },
  { type: "action", label: "Ask someone to act", note: "What has to be done" },
  { type: "escalate", label: "Pass to management", note: "What they have to decide" },
  { type: "resolve", label: "Already solved", note: "How it was solved" },
];
export const LOG_TEXT = {
  accept: "accepted the reason",
  clarify: "asked",
  answer: "answered",
  reschedule: "gave a new date",
  reassign: "gave it to someone else",
  action: "asked for action",
  escalate: "passed it to management",
  resolve: "marked it solved",
  done: "finished the action",
};

export const REPEAT_DAYS = 3;
export const addDays = (key, days) => new Date(Date.parse(`${key}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
export const fullDay = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const clock = (value) => (value ? new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "");
export const stamp = (value) => new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const dueText = ({ dueDay, originalDueDay }) =>
  [dueDay && `due ${dayText(dueDay)}`, originalDueDay && originalDueDay !== dueDay && `first due ${dayText(originalDueDay)}`].filter(Boolean).join(", ");
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A plain page for the browser's Print / Save as PDF. `blocks`: [{ heading, text, table: [head, ...rows] }] */
export const printPage = (title, subtitle, blocks) => {
  const page = window.open("", "_blank");
  if (!page) return false;
  const doc = page.document;
  const add = (parent, tag, text) => {
    const el = doc.createElement(tag);
    if (text !== undefined) el.textContent = text === null ? "" : String(text);
    parent.appendChild(el);
    return el;
  };
  doc.title = title;
  add(doc.head, "style", "body{font:12px Arial,sans-serif;color:#1e293b;margin:24px}h1{font-size:18px;margin:0}h2{font-size:13px;margin:18px 0 4px;break-after:avoid}p{color:#475569;margin:4px 0 12px;white-space:pre-wrap}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top}th{background:#f1f5f9}tr{break-inside:avoid}@page{size:landscape}");
  add(doc.body, "h1", title);
  add(doc.body, "p", subtitle);
  blocks.forEach(({ heading, text, table: rows }) => {
    if (heading) add(doc.body, "h2", heading);
    if (text) add(doc.body, "p", text);
    if (!rows) return;
    const table = add(doc.body, "table");
    const headRow = add(add(table, "thead"), "tr");
    rows[0].forEach((cell) => add(headRow, "th", cell));
    const body = add(table, "tbody");
    rows.slice(1).forEach((row) => {
      const tr = add(body, "tr");
      row.forEach((cell) => add(tr, "td", cell));
    });
  });
  page.focus();
  page.print();
  return true;
};
export const printTable = (title, subtitle, table) => printPage(title, subtitle, [{ table }]);
