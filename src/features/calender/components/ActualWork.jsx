import { FiCheckCircle, FiCornerUpLeft } from "react-icons/fi";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const EVENTS = [
  { key: "submitted", label: "Submitted", style: "bg-purple-50 text-purple-700" },
  { key: "approved", label: "Approved", style: "bg-emerald-50 text-emerald-700" },
  { key: "sentBack", label: "Sent back", style: "bg-red-50 text-red-700" },
];

const STATUS = {
  todo: "To do",
  "in-progress": "In progress",
  "on-review": "On review",
  "on-hold": "On hold",
  paused: "Paused",
  "re-work": "Re-work",
  approved: "Approved",
  "client-approved": "Client approved",
  completed: "Completed",
};

const timeOf = (value) =>
  new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/**
 * Work really done on a day, e.g. "3 done": next to the planned hours, never
 * mixed with them. "1 submitted" is work handed in that day and sent back since;
 * "1 update" is a day with only approvals or work sent back.
 */
export const ActualWorkBadge = ({ day, onClick }) => {
  if (!day?.items.length) return null;
  const { finished, submitted, approved, sentBack } = day;
  const title = [
    `Work done this day: ${plural(finished, "subtask")} finished`,
    `${submitted} submitted, ${approved} approved, ${sentBack} sent back`,
    "by the day it happened, whatever the due date. Click for the list",
  ].join(" · ");
  return (
    <button
      type="button"
      data-testid="actual-badge"
      data-finished={finished}
      title={title}
      onClick={onClick}
      className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-[2px] text-[9px] font-bold leading-none md:text-[10px] ${
        finished ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-gray-200 text-gray-700 hover:bg-gray-300"
      }`}
    >
      {finished > 0 && <FiCheckCircle />}
      {finished || submitted || day.items.length}
      <span className="hidden md:inline">
        {finished ? "done" : submitted ? "submitted" : day.items.length === 1 ? "update" : "updates"}
      </span>
      {finished > 0 && sentBack > 0 && (
        <span className="ml-0.5 inline-flex items-center">
          <FiCornerUpLeft />
          {sentBack}
        </span>
      )}
    </button>
  );
};

/** The month's total, split so it can be checked against the dashboards. */
export const ActualWorkStrip = ({ month, monthName }) => {
  if (!month) return null;
  return (
    <div
      data-testid="actual-strip"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#E6EBF5] px-4 py-2 text-xs text-gray-600"
      title="Main tasks are not added: their work is their subtasks' work. Paused projects are left out, as on the dashboards."
    >
      <span className="flex items-center gap-1 font-semibold text-emerald-700">
        <FiCheckCircle /> {plural(month.finished, "subtask")} finished in {monthName}
      </span>
      {month.finished > 0 && (
        <span>
          {month.completed} completed, {month.approved} approved, {month.onReview} on review now
        </span>
      )}
      {month.sentBack > 0 && <span className="font-semibold text-red-600">{month.sentBack} sent back</span>}
      <span className="text-gray-400">
        &ldquo;Done&rdquo; is the day work was finished. Cards sit on their due date.
      </span>
    </div>
  );
};

/** Every subtask that was submitted, approved or sent back on the day opened. */
export const ActualWorkList = ({ day }) => {
  if (!day?.items.length) return null;
  return (
    <div className="mb-4" data-testid="actual-list">
      <h4 className="flex items-center gap-2 text-sm font-medium text-gray-700">
        <FiCheckCircle className="text-emerald-600" />
        Work done this day ({plural(day.finished, "subtask")} finished)
      </h4>
      <p className="mb-2 text-[11px] text-gray-500">
        By the day it happened, whatever the due date: {day.submitted} submitted, {day.approved} approved, {day.sentBack}{" "}
        sent back.
      </p>
      <ul className="flex flex-col gap-y-1">
        {day.items.map((item) => (
          <li
            key={`${item.subTaskId}-${item.assignedTo.map((p) => p._id).join("-")}`}
            data-testid="actual-row"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-gray-200 px-2.5 py-1.5 text-xs"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-gray-800">{item.title}</p>
              <p className="truncate text-[11px] text-gray-500">
                {[item.parentTask?.title, item.project?.name || "No project", item.assignedTo.map((p) => p.name).join(", ")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {EVENTS.filter(({ key }) => item.events[key]).map(({ key, label, style }) => (
              <span key={key} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${style}`}>
                {label} {timeOf(item.events[key])}
              </span>
            ))}
            <span className="text-[10px] text-gray-400">Now: {STATUS[item.status] || item.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
