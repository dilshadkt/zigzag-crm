import { FiArrowLeft, FiArrowRight, FiLink } from "react-icons/fi";
import { MdOutlineEventRepeat } from "react-icons/md";
import { changeReason, dayLabel, plural, spareText } from "./helpers";
import { formatDuration, formatHoursShort, minutesSourceLabel } from "../../../../utils/workHours";

// Spare working days after the move: tight in amber, short in red
const spareStyle = (spare) => {
  if (spare === null || spare === undefined) return "bg-gray-100 text-gray-500";
  if (spare < 0) return "bg-red-100 text-red-700";
  if (spare === 0) return "bg-amber-100 text-amber-800";
  return "bg-emerald-50 text-emerald-700";
};

const ChangeRow = ({ change, targetName, titleOf }) => {
  const isPush = change.kind === "push";
  const sooner = change.direction === "earlier";
  return (
    <li
      data-testid="rebalance-change"
      data-subtask-id={change.subTaskId}
      data-kind={change.kind}
      data-direction={change.direction || "later"}
      className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white px-3 py-2.5"
    >
      <span
        className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${
          isPush ? "bg-sky-50 text-sky-600" : sooner ? "bg-violet-50 text-violet-600" : "bg-indigo-50 text-indigo-600"
        }`}
        title={
          isPush ? "Moved to keep the stage order" : sooner ? "Brought forward: its deadline is close" : "Moved to lighten the day"
        }
      >
        {isPush ? <FiLink /> : sooner ? <FiArrowLeft /> : <MdOutlineEventRepeat />}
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
          {change.projectName && (
            <span
              data-testid="rebalance-change-project"
              className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700"
            >
              {change.projectName}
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
          {sooner && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
              Done sooner
            </span>
          )}
          {change.deadline && (
            <span
              data-testid="rebalance-change-spare"
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${spareStyle(change.spareAfter)}`}
              title={
                change.latestDue
                  ? `Main task due ${dayLabel(change.deadline)}. With the stages after it, this should be due by ${dayLabel(change.latestDue)}.`
                  : `Main task due ${dayLabel(change.deadline)}`
              }
            >
              Deadline {dayLabel(change.deadline)} · {spareText(change.spareAfter)}
            </span>
          )}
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
        <span
          className={`rounded-md px-2 py-1 font-bold ${sooner ? "bg-violet-50 text-violet-700" : "bg-indigo-50 text-indigo-700"}`}
        >
          {dayLabel(change.toDate)}
        </span>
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

  // Reordering by deadline is its own group; the rest are grouped by the day relieved
  const isUrgency = (change) => ["urgent_first", "makes_room", "pulled_forward"].includes(change.reasonCode);
  const urgency = changes.filter(isUrgency);
  const groups = urgency.length ? [{ day: "urgent", urgent: true, items: urgency }] : [];
  changes
    .filter((change) => !isUrgency(change))
    .forEach((change) => {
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
              <span className="font-bold text-gray-700">
                {group.urgent ? "Urgent deadlines first" : dayLabel(group.day)}
              </span>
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
