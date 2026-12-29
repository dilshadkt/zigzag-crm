import { FiAlertOctagon, FiAlertTriangle, FiCheckCircle, FiInfo } from "react-icons/fi";
import { STATUS_LABELS, dayLabel, names, plural, spareText } from "./helpers";

const VERDICTS = {
  safe: {
    icon: FiCheckCircle,
    style: "border-emerald-100 bg-emerald-50 text-emerald-800",
    iconStyle: "text-emerald-600",
    title: "Safe to apply",
    text: () => "Every day gets within the limit, and no deadline, stage or person is put at risk.",
  },
  needs_review: {
    icon: FiAlertTriangle,
    style: "border-amber-200 bg-amber-50 text-amber-900",
    iconStyle: "text-amber-600",
    title: "Possible, with risks to check",
    text: ({ toConfirm, deadlines }) =>
      [
        toConfirm ? `${plural(toConfirm, "risk")} below to check` : null,
        deadlines ? `${plural(deadlines, "main task deadline")} to approve` : null,
      ]
        .filter(Boolean)
        .join(" and ") + " before applying.",
  },
  partial: {
    icon: FiAlertTriangle,
    style: "border-orange-200 bg-orange-50 text-orange-900",
    iconStyle: "text-orange-600",
    title: "Only a partial fix",
    text: ({ stillOver }) =>
      `${plural(stillOver, "day")} stay${stillOver === 1 ? "s" : ""} over the limit after this plan. The rest can be applied.`,
  },
  not_possible: {
    icon: FiAlertOctagon,
    style: "border-red-200 bg-red-50 text-red-800",
    iconStyle: "text-red-600",
    title: "Cannot be fixed automatically",
    text: ({ limited }) =>
      `${
        limited ? "Nothing in the selected projects" : "Nothing"
      } can move without breaking a deadline, the stage order or someone else's limit. See what is stuck below.`,
  },
};

const LEVEL = {
  high: { icon: FiAlertOctagon, style: "text-red-600" },
  warning: { icon: FiAlertTriangle, style: "text-amber-600" },
  info: { icon: FiInfo, style: "text-sky-600" },
};

const Quote = ({ children }) => <span className="font-semibold text-gray-800">&ldquo;{children}&rdquo;</span>;

const inTask = (risk) => (risk.parentTitle ? <span className="text-gray-500"> in {risk.parentTitle}</span> : null);

/** The sentence for one risk. */
const RiskText = ({ risk, targetName }) => {
  switch (risk.code) {
    case "squeezes_next_stage":
      return (
        <>
          <Quote>{risk.title}</Quote>
          {inTask(risk)} moves to {dayLabel(risk.toDate)}: the stages after it would not have their full working time
          before the deadline ({dayLabel(risk.deadline)}).
          {risk.latestDue ? ` To be safe it should be due by ${dayLabel(risk.latestDue)}.` : ""}
        </>
      );
    case "no_spare_left":
      return (
        <>
          <Quote>{risk.title}</Quote>
          {inTask(risk)} moves to {dayLabel(risk.toDate)}, which uses its last spare day before the deadline (
          {dayLabel(risk.deadline)}). Any delay now makes the main task late.
        </>
      );
    case "pulled_earlier":
      return (
        <>
          <Quote>{risk.title}</Quote>
          {inTask(risk)} ({names(risk.people)}) is brought forward from {dayLabel(risk.fromDate)} to{" "}
          {dayLabel(risk.toDate)}, so a later stage can meet the deadline. Check it can be done that soon.
        </>
      );
    case "waits_for_previous":
      return (
        <>
          <Quote>{risk.title}</Quote>
          {inTask(risk)} is brought forward to {dayLabel(risk.toDate)}, but it waits for{" "}
          {risk.waitsFor
            .map((stage) => `"${stage.title}" (${names(stage.people)}, due ${dayLabel(stage.date)})`)
            .join(", ")}
          . If that is late, this cannot start on time.
        </>
      );
    case "overdue_stage":
      return (
        <>
          {risk.parentTitle ? <Quote>{risk.parentTitle}</Quote> : "This task"} is already behind:{" "}
          <span className="font-semibold">{risk.title}</span> ({names(risk.people)}) was due {dayLabel(risk.date)} and is
          still {STATUS_LABELS[risk.status] || risk.status}. Moving its other stages does not fix that.
        </>
      );
    case "started_work_moved":
      return (
        <>
          <Quote>{risk.title}</Quote> is already {STATUS_LABELS[risk.status] || risk.status}. Only its date moves, from{" "}
          {dayLabel(risk.fromDate)} ({targetName} does not work that day) to {dayLabel(risk.toDate)}.
        </>
      );
    case "others_affected":
      return (
        <>
          <span className="font-semibold text-gray-800">{names(risk.people)}</span>&apos;s work moves too, to keep the
          stage order:{" "}
          {risk.changes.map((change) => `"${change.title}" to ${dayLabel(change.toDate)}`).join(", ")}. Nobody goes over
          their limit.
        </>
      );
    case "urgent_stays":
      return (
        <>
          <Quote>{risk.title}</Quote>
          {inTask(risk)} has little time before its deadline ({dayLabel(risk.deadline)}) but stays on{" "}
          {dayLabel(risk.date)}:{" "}
          {risk.reason === "waits"
            ? `it waits for ${risk.waitsFor
                .map((stage) => `"${stage.title}" (${names(stage.people)}${stage.date ? `, due ${dayLabel(stage.date)}` : ""})`)
                .join(", ")}.`
            : "there is no room on an earlier day, and nothing there can move."}
        </>
      );
    case "already_short":
      return (
        <>
          {plural(risk.count, "task")} of {targetName}&apos;s {risk.count === 1 ? "was" : "were"} already short of time
          before this plan (not caused by it):
          <ul className="mt-1 space-y-0.5">
            {risk.items.map((item) => (
              <li key={item.subTaskId} className="text-gray-600">
                <span className="font-semibold text-gray-700">{item.title}</span>
                {item.parentTitle ? ` in ${item.parentTitle}` : ""}: due {dayLabel(item.date)}, main task due{" "}
                {dayLabel(item.deadline)}
                {item.latestDue ? `, should be done by ${dayLabel(item.latestDue)}` : ""} ({spareText(item.spareBefore)})
              </li>
            ))}
            {risk.count > risk.items.length && <li className="text-gray-400">and {risk.count - risk.items.length} more</li>}
          </ul>
        </>
      );
    default:
      return <>{risk.code}</>;
  }
};

/**
 * The check run before anything changes: can the plan be done, and what could
 * go wrong with deadlines, the stages of the same task and other people. Risks
 * the plan causes need a tick before Apply.
 */
const RiskCheck = ({ plan, targetName, confirmed, onConfirm }) => {
  const verdict = VERDICTS[plan.verdict];
  // Days still over the limit are listed in their own box below
  const risks = (plan.risks || []).filter((risk) => risk.code !== "still_over");
  const toConfirm = risks.filter((risk) => risk.needsConfirm).length;
  if (!verdict && !risks.length) return null;

  return (
    <section className="space-y-3" data-testid="rebalance-risk-check" data-verdict={plan.verdict}>
      {verdict && (
        <div className={`flex items-start gap-3 rounded-2xl border p-4 ${verdict.style}`} data-testid="rebalance-verdict">
          <verdict.icon className={`mt-0.5 flex-shrink-0 text-xl ${verdict.iconStyle}`} />
          <div className="text-sm">
            <p className="font-bold">{verdict.title}</p>
            <p className="mt-0.5 text-xs">
              {verdict.text({
                toConfirm,
                deadlines: plan.deadlineChanges?.length || 0,
                stillOver: plan.unresolved?.length || 0,
                limited: plan.scope?.allProjects === false,
              })}
            </p>
          </div>
        </div>
      )}

      {risks.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="mb-2 flex items-baseline gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">Risk check</h3>
            <span className="text-[11px] text-gray-400">deadlines, the other stages of each task, other people</span>
          </div>
          <ul className="space-y-2">
            {risks.map((risk, index) => {
              const level = LEVEL[risk.level] || LEVEL.info;
              return (
                <li
                  key={`${risk.code}-${risk.subTaskId || risk.userId || index}`}
                  data-testid="rebalance-risk"
                  data-code={risk.code}
                  data-level={risk.level}
                  className="flex items-start gap-2 text-xs leading-relaxed text-gray-600"
                >
                  <level.icon className={`mt-0.5 flex-shrink-0 ${level.style}`} />
                  <div className="min-w-0 flex-1">
                    <RiskText risk={risk} targetName={targetName} />
                  </div>
                </li>
              );
            })}
          </ul>
          {toConfirm > 0 && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-gray-100 pt-3 text-xs font-semibold text-gray-700">
              <input
                type="checkbox"
                data-testid="confirm-risks"
                checked={confirmed}
                onChange={(event) => onConfirm(event.target.checked)}
                className="rounded border-gray-300"
              />
              I have checked {toConfirm === 1 ? "this risk" : `these ${toConfirm} risks`} and want to go ahead
            </label>
          )}
        </div>
      )}
    </section>
  );
};

export default RiskCheck;
