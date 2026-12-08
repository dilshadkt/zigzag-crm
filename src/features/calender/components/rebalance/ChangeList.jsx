import { FiArrowRight, FiLink } from "react-icons/fi";
import { MdOutlineEventRepeat } from "react-icons/md";
import { changeReason, dayLabel, plural } from "./helpers";
import { formatDuration, formatHoursShort, minutesSourceLabel } from "../../../../utils/workHours";

const ChangeRow = ({ change, targetName, titleOf }) => {
  const isPush = change.kind === "push";
  return (
    <li
      data-testid="rebalance-change"
      data-subtask-id={change.subTaskId}
      data-kind={change.kind}
      className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white px-3 py-2.5"
    >
      <span
        className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${
          isPush ? "bg-sky-50 text-sky-600" : "bg-indigo-50 text-indigo-600"
        }`}
        title={isPush ? "Moved to keep the stage order" : "Moved to lighten the day"}
      >
        {isPush ? <FiLink /> : <MdOutlineEventRepeat />}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-semibold text-gray-800" title={change.title}>
            {change.title}
          </span>
          {change.parentTitle && (
            <span className="truncate text-xs text-gray-400" title={change.parentTitle}>
              in {change.parentTitle}
            </span>
          )}
          {change.minutes > 0 && (
            <span
              data-testid="rebalance-change-minutes"
              className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600"
              title={`About ${formatDuration(change.minutes)}: ${minutesSourceLabel(change.minutesSource)}`}
            >
              {formatDuration(change.minutes)}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-gray-500">{changeReason(change, targetName, titleOf)}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {(change.assignees || []).map((person) => (
            <span
              key={person.userId}
              className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600"
            >
              {person.name || "Someone"}
            </span>
          ))}
          {change.needsDeadlineChange && (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
              Needs the deadline change
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-shrink-0 items-center gap-1.5 text-xs">
        <span className="text-gray-400 line-through">{dayLabel(change.fromDate)}</span>
        <FiArrowRight className="text-gray-400" />
        <span className="rounded-md bg-indigo-50 px-2 py-1 font-bold text-indigo-700">{dayLabel(change.toDate)}</span>
      </div>
    </li>
  );
};

/**
 * The suggested changes, grouped by the employee's day each one relieves, with
 * that day's load before and after.
 */
const ChangeList = ({ changes, before, after, targetUserId, targetName }) => {
  const titleById = new Map(changes.map((c) => [c.subTaskId, c.title]));
  const titleOf = (id) => titleById.get(id);
  const dayOf = (report, key) =>
    report.find((p) => p.userId === targetUserId)?.days.find((d) => d.date === key);

  const groups = [];
  changes.forEach((change) => {
    const last = groups[groups.length - 1];
    if (last && last.day === change.overloadedDay) last.items.push(change);
    else groups.push({ day: change.overloadedDay, items: [change] });
  });

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const was = dayOf(before, group.day);
        const now = dayOf(after, group.day);
        return (
          <section key={group.day}>
            <header className="mb-2 flex items-center gap-2 text-xs">
              <span className="font-bold text-gray-700">{dayLabel(group.day)}</span>
              {was && now && (
                <span className="text-gray-500">
                  {targetName}: <span className="font-semibold text-red-600">{formatHoursShort(was.load)}</span>
                  <FiArrowRight className="mx-1 inline" />
                  <span className="font-semibold text-emerald-700">{formatHoursShort(now.load)}</span> of{" "}
                  {formatHoursShort(now.capacity)}
                </span>
              )}
              <span className="ml-auto text-gray-400">{plural(group.items.length, "change")}</span>
            </header>
            <ul className="space-y-2">
              {group.items.map((change) => (
                <ChangeRow key={change.subTaskId} change={change} targetName={targetName} titleOf={titleOf} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
};

export default ChangeList;
