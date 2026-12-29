import { plural } from "../calender/components/rebalance/helpers";

// Reason codes from crm-api monthPlanner.js (cannot fit) and monthPlanData.js (blocked)
const CANNOT_FIT = {
  no_room: "the people who can do it are full",
  away: "everyone who can do it is off or on leave",
  no_time: "not enough days between its stages",
  month_over: "no working days left this month",
};
const BLOCKED = {
  no_flow: "no task flow picked",
  flow_gone: "its task flow was removed",
  empty_flow: "its task flow has no stages",
  no_people: "nobody has the position a stage needs",
};

const linesOf = (group, texts, label, tone) =>
  Object.entries(group || {}).map(([code, count]) => ({
    key: `${label}:${code}`,
    count,
    label,
    text: texts[code] || "cannot be planned",
    tone,
  }));

/** Every piece left in the packages: planned, or the reason it is not. */
const PlanReconciliation = ({ reconciliation: r, unticked = 0, excluded = 0 }) => {
  const lines = [
    ...linesOf(r.blockedBy, BLOCKED, "Blocked", "text-amber-800"),
    ...linesOf(r.cannotFitBy, CANNOT_FIT, "Can't fit", "text-red-700"),
    { key: "existing", count: r.existing, label: "May already exist", text: "saved as extra work, check below", tone: "text-indigo-700" },
    { key: "held", count: r.heldBack, label: "Held back", text: "you unticked the client's work or lowered the number", tone: "text-gray-600" },
  ].filter((line) => line.count > 0);
  if (!lines.length && !unticked && !r.notNeeded && !excluded) return null;

  return (
    <div className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs text-gray-600" data-testid="plan-reconciliation">
      <p>
        <b className="text-gray-800">{plural(r.total, "piece")}</b> left in the packages: <b className="text-gray-800">{r.planned}</b>{" "}
        planned{unticked ? ` (${unticked} of them unticked)` : ""}
        {lines.length ? `, ${r.total - r.planned} not planned:` : "."}
      </p>
      {lines.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {lines.map((line) => (
            <li key={line.key} data-testid="plan-reason" data-reason={line.key} data-count={line.count}>
              <b className={line.tone}>
                {line.count} {line.label.toLowerCase()}
              </b>
              : {line.text}
            </li>
          ))}
        </ul>
      )}
      {(r.notNeeded > 0 || excluded > 0) && (
        <p className="mt-1 text-[11px] text-gray-500">
          Not in this total:{" "}
          {[
            r.notNeeded ? `${r.notNeeded} marked not needed this month` : null,
            excluded ? `${excluded} of stopped or ended clients` : null,
          ]
            .filter(Boolean)
            .join(", ")}
          . See the lists below.
        </p>
      )}
    </div>
  );
};

/** Creating only part of the month needs a yes; it resets when the numbers change. */
export const PartialApproval = ({ creating, total, monthTitle, checked, disabled, onChange }) => (
  <label
    className="flex cursor-pointer items-start gap-2 border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800"
    data-testid="plan-partial"
  >
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 h-4 w-4 rounded text-indigo-600"
      data-testid="plan-partial-check"
    />
    <span>
      <b>
        This creates {creating} of {total} for {monthTitle}.
      </b>{" "}
      The other {total - creating} will have no task and stay in the packages. Create only these for now.
    </span>
  </label>
);

export default PlanReconciliation;
