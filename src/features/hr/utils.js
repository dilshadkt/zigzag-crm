export { fmtMoney, errorMessage } from "../accounts/utils/format";
export { fmtDay, fmtDateTime, dayKey, todayKey, fmtSize } from "../academy/utils";

export const STAGE = {
  applied: { label: "Applied", cls: "bg-slate-100 text-slate-700", dot: "bg-slate-400" },
  screening: { label: "Screening", cls: "bg-blue-50 text-blue-700", dot: "bg-blue-500" },
  interview: { label: "Interview", cls: "bg-violet-50 text-violet-700", dot: "bg-violet-500" },
  offer: { label: "Offer", cls: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  hired: { label: "Hired", cls: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700", dot: "bg-red-500" },
  withdrawn: { label: "Withdrawn", cls: "bg-slate-100 text-slate-500", dot: "bg-slate-300" },
};
export const OPEN_STAGES = ["applied", "screening", "interview", "offer"];
export const BOARD_STAGES = [...OPEN_STAGES, "hired"];

export const SOURCE_LABELS = {
  referral: "Referral",
  walk_in: "Walk-in",
  linkedin: "LinkedIn",
  naukri: "Naukri",
  indeed: "Indeed",
  academy: "Our academy",
  website: "Website",
  other: "Other",
};

export const JOB_STATUS = {
  open: { label: "Open", cls: "bg-emerald-50 text-emerald-700" },
  on_hold: { label: "On hold", cls: "bg-amber-50 text-amber-700" },
  closed: { label: "Closed", cls: "bg-slate-100 text-slate-500" },
  filled: { label: "Filled", cls: "bg-blue-50 text-blue-700" },
};

export const EMPLOYMENT_LABELS = { permanent: "Permanent", intern: "Internship" };

export const DETAILS_STATUS = {
  not_sent: { label: "Details not asked", cls: "bg-slate-100 text-slate-500" },
  sent: { label: "Details link sent", cls: "bg-blue-50 text-blue-700" },
  submitted: { label: "Details to check", cls: "bg-amber-50 text-amber-700" },
  needs_changes: { label: "Changes asked", cls: "bg-red-50 text-red-700" },
  verified: { label: "Details checked", cls: "bg-emerald-50 text-emerald-700" },
};

export const OFFER_STATUS = {
  none: { label: "No offer", cls: "bg-slate-100 text-slate-500" },
  draft: { label: "Offer draft", cls: "bg-slate-100 text-slate-700" },
  sent: { label: "Offer sent", cls: "bg-blue-50 text-blue-700" },
  accepted: { label: "Offer accepted", cls: "bg-emerald-50 text-emerald-700" },
  declined: { label: "Offer declined", cls: "bg-red-50 text-red-700" },
};

/** "3 days", "today" for how long someone has been in a stage. */
export const sinceLabel = (value) => {
  if (!value) return "";
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  return `${days} days`;
};

/** A phone number as a wa.me link (Indian numbers get 91 in front). */
export const waLink = (phone, text = "") => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

export const INTERVIEW_STATUS = {
  scheduled: { label: "Scheduled", cls: "bg-blue-50 text-blue-700" },
  completed: { label: "Done", cls: "bg-emerald-50 text-emerald-700" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-500" },
  no_show: { label: "Didn't come", cls: "bg-red-50 text-red-700" },
};

export const MODE_LABELS = { in_person: "In person", online: "Online", phone: "Phone call" };

export const RECOMMENDATION = {
  hire: { label: "Hire", cls: "bg-emerald-50 text-emerald-700", active: "bg-emerald-600 text-white border-emerald-600" },
  hold: { label: "Hold", cls: "bg-amber-50 text-amber-700", active: "bg-amber-500 text-white border-amber-500" },
  reject: { label: "Reject", cls: "bg-red-50 text-red-700", active: "bg-red-600 text-white border-red-600" },
};

/** "Mon, 14 Dec, 3:30 pm" in Indian time. */
export const fmtWhen = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

/** A Date as the value of an <input type="datetime-local"> (browser time). */
export const toLocalInput = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const DOC_TYPE_LABELS = {
  photo: "Photo",
  id_proof: "ID proof (Aadhaar / passport / licence)",
  address_proof: "Address proof",
  education: "Education certificate",
  experience: "Experience / relieving letter",
  payslip: "Last payslip",
  pan: "PAN card",
  bank_proof: "Bank passbook / cheque",
  other: "Other",
};

export const DOC_STATUS = {
  pending: { label: "To check", cls: "bg-amber-50 text-amber-700" },
  verified: { label: "Checked", cls: "bg-emerald-50 text-emerald-700" },
  rejected: { label: "Needs a new one", cls: "bg-red-50 text-red-700" },
};

export const INTERN_STATE = {
  no_dates: { label: "No end date", cls: "bg-slate-100 text-slate-500" },
  upcoming: { label: "Not started", cls: "bg-blue-50 text-blue-700" },
  active: { label: "Ongoing", cls: "bg-emerald-50 text-emerald-700" },
  ending: { label: "Ending soon", cls: "bg-amber-50 text-amber-700" },
  overdue: { label: "End date passed", cls: "bg-red-50 text-red-700" },
};

export const EXIT_TYPE_LABELS = {
  resignation: "Resignation",
  termination: "Termination",
  internship_end: "End of internship",
  absconding: "Stopped coming (absconding)",
  other: "Other",
};

export const EXIT_STATUS = {
  notice: { label: "On notice", cls: "bg-amber-50 text-amber-700" },
  clearance: { label: "Clearance", cls: "bg-red-50 text-red-700" },
  completed: { label: "Left", cls: "bg-slate-100 text-slate-600" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-400" },
};

/** "in 3 days", "today", "2 days ago" */
export const daysLabel = (days) => {
  if (days === null || days === undefined) return "";
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
};

// Policies: warning letters and other letters go to chosen people only, privately
/** Letters go to chosen people only, and stay private to them. */
export const PERSONAL_KINDS = ["appreciation", "warning", "letter"];
/** Every kind of HR document, grouped for the picker. */
export const KIND_GROUPS = [
  {
    label: "For staff",
    kinds: [
      { value: "policy", label: "Policy" },
      { value: "sop", label: "SOP" },
      { value: "handbook", label: "Handbook" },
      { value: "circular", label: "Circular" },
      { value: "notice", label: "Notice" },
      { value: "report", label: "Report" },
    ],
  },
  {
    label: "Letters to chosen people (private)",
    kinds: [
      { value: "appreciation", label: "Appreciation letter" },
      { value: "warning", label: "Warning letter" },
      { value: "letter", label: "Other letter" },
    ],
  },
];
export const KIND_CHIP = {
  policy: "bg-blue-50 text-[#3F8CFF]",
  sop: "bg-cyan-50 text-cyan-700",
  handbook: "bg-indigo-50 text-indigo-700",
  circular: "bg-teal-50 text-teal-700",
  notice: "bg-amber-50 text-amber-700",
  report: "bg-slate-100 text-slate-700",
  appreciation: "bg-emerald-50 text-emerald-700",
  warning: "bg-red-50 text-red-600",
  letter: "bg-violet-50 text-violet-700",
};
/** "All staff", the departments, positions, or people a document is for. */
export const audienceText = (a, { max = 3 } = {}) => {
  const people = a?.people || [];
  if (people.length) {
    const names = people.slice(0, max).map((p) => p.name);
    return people.length > max ? `${names.join(", ")} +${people.length - max}` : names.join(", ");
  }
  if (a?.positions?.length) return a.positions.join(", ");
  if (a?.all) return "All staff";
  return (a?.departments || []).map((d) => d.name).join(", ") || "—";
};
/** Where a person stands on one document, as HR reads it. */
export const POLICY_STATUS = {
  acknowledged: { label: "Acknowledged", cls: "bg-emerald-50 text-emerald-700" },
  opened: { label: "Viewed", cls: "bg-blue-50 text-[#3F8CFF]" },
  pending: { label: "Pending", cls: "bg-amber-50 text-amber-700" },
};
