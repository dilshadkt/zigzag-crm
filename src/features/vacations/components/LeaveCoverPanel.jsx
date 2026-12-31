import MeetingsInLeave from "./MeetingsInLeave";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { RiCheckLine, RiErrorWarningLine, RiUserSharedLine, RiCalendarScheduleLine, RiArrowGoBackLine } from "react-icons/ri";
import { useLeaveCover, useApplyLeaveCover, useUndoLeaveCover } from "../hooks/useVacations";
import { formatDuration, formatHoursShort } from "../../../utils/workHours";

// Suggestions for the work due on one leave (crm-api leaveCoverController):
// move a task to a day the person is back, or give it to someone in the same
// position or department with room. The best option is picked for each task;
// the planner can change it or leave the task for later.

const dayLabel = (key) =>
  key
    ? new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
    : "—";

const firstName = (name) => String(name || "").split(" ")[0] || name;

const LATER = "later";

const optionValue = (option) =>
  option.kind === "reassign" ? `reassign:${option.userId}` : `${option.kind}:${option.toKey}`;

const optionText = (option, employeeName) => {
  if (option.kind === "keep") {
    return {
      title: "Keep it: it fits in the half day worked",
      detail: `${firstName(employeeName)}: ${formatHoursShort(option.day.load)} of ${formatHoursShort(option.day.capacity)} that day`,
    };
  }
  if (option.kind === "move") {
    const others = (option.others || [])
      .map((o) => `${firstName(o.name)} ${formatHoursShort(o.day.load)} of ${formatHoursShort(o.day.capacity)}`)
      .join(", ");
    return {
      title: `Move to ${dayLabel(option.toKey)}, ${option.side === "after" ? "after the leave" : "before the leave"}`,
      detail: `${firstName(employeeName)}: ${formatHoursShort(option.day.load)} of ${formatHoursShort(option.day.capacity)} that day${
        others ? ` · ${others}` : ""
      }`,
    };
  }
  return {
    title: `Give to ${option.name}${option.position ? ` · ${option.position}` : ""}`,
    detail: `${option.samePosition ? "Same position" : "Same department"} · ${firstName(option.name)}: ${formatHoursShort(
      option.day.load
    )} of ${formatHoursShort(option.day.capacity)} on ${dayLabel(option.toKey)}`,
  };
};

const actionFor = (conflict, value) => {
  if (!value || value === LATER) return null;
  const option = conflict.options.find((o) => optionValue(o) === value);
  if (!option || option.kind === "keep") return null;
  return option.kind === "move"
    ? { subTaskId: conflict.subTaskId, kind: "move", toKey: option.toKey }
    : { subTaskId: conflict.subTaskId, kind: "reassign", userId: option.userId };
};

const LeaveCoverPanel = ({ vacationId, onlySubTaskIds = null, onApplied, showHistory = true }) => {
  const { data, isLoading, error } = useLeaveCover(vacationId);
  const applyCover = useApplyLeaveCover();
  const cover = data?.cover;
  const conflicts = useMemo(() => {
    const all = cover?.conflicts || [];
    if (!onlySubTaskIds) return all;
    const wanted = new Set(onlySubTaskIds.map(String));
    return all.filter((c) => wanted.has(String(c.subTaskId)));
  }, [cover, onlySubTaskIds]);

  // The suggested option for each task, until the planner changes it
  const [choice, setChoice] = useState({});
  useEffect(() => {
    const next = {};
    conflicts.forEach((c) => {
      next[c.subTaskId] = c.recommended === null ? LATER : optionValue(c.options[c.recommended]);
    });
    setChoice(next);
  }, [conflicts]);

  const actions = conflicts.map((c) => actionFor(c, choice[c.subTaskId])).filter(Boolean);

  const apply = () => {
    applyCover.mutate(
      { vacationId, actions },
      {
        onSuccess: (result) => {
          const count = result.applied?.actions?.length || actions.length;
          toast.success(`Cover arranged: ${count} task${count === 1 ? "" : "s"} changed`);
          onApplied?.(result);
        },
        onError: (err) => {
          toast.error(err?.message || "Could not arrange cover");
        },
      }
    );
  };

  if (isLoading) {
    return <p className="px-1 py-6 text-center text-xs text-gray-400">Working out cover…</p>;
  }
  if (error) {
    return (
      <p className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-3 text-xs text-gray-500" data-testid="leave-cover-error">
        {error?.message || "Could not load suggestions"}
      </p>
    );
  }
  if (!cover) return null;

  const { employee, leave } = cover;
  const range = leave.startKey === leave.endKey ? dayLabel(leave.startKey) : `${dayLabel(leave.startKey)} to ${dayLabel(leave.endKey)}`;
  const history = data?.history || [];
  const withdrawn = ["cancelled", "rejected"].includes(leave.status);
  const undoableLeft = history.some(
    (r) => r.undoable && ["applied", "partially_undone"].includes(r.status) && r.actions.some((a) => !a.undone)
  );

  return (
    <div className="space-y-3" data-testid="leave-cover">
      <MeetingsInLeave meetings={data?.meetings} />
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2.5">
        <p className="text-xs font-semibold text-indigo-900">
          {withdrawn
            ? `${employee.name}'s leave ${range}${leave.isHalfDay ? " (half day)" : ""} was ${leave.status}.`
            : `${employee.name} ${leave.status === "pending" ? "asked for" : "is on"} leave ${range}${leave.isHalfDay ? " (half day)" : ""}.`}
        </p>
        <p className="mt-0.5 text-[11px] text-indigo-700" data-testid="leave-cover-summary">
          {withdrawn && undoableLeft
            ? "The cover below is no longer needed. Undo it to put the tasks back as they were."
            : withdrawn
            ? "Nothing needs cover now."
            : cover.inactiveReason
            ? "This leave needs no cover (cancelled, rejected, over or remote work)."
            : conflicts.length === 0
            ? "No open work is due on these days."
            : `${conflicts.length} task${conflicts.length === 1 ? " is" : "s are"} due then. Suggestions keep everyone within their working hours and keep each task before its next stage and deadline.`}
        </p>
      </div>

      {conflicts.map((conflict) => {
        const selected = choice[conflict.subTaskId];
        return (
          <div
            key={conflict.subTaskId}
            className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm"
            data-testid="leave-cover-task"
            data-subtask-id={conflict.subTaskId}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-gray-800">
                  {conflict.parentTitle ? `${conflict.parentTitle} · ` : ""}
                  {conflict.title}
                </p>
                <p className="text-[11px] text-gray-500">
                  Due {dayLabel(conflict.dueKey)}
                  {conflict.minutes ? ` · about ${formatDuration(conflict.minutes)}` : ""}
                  {conflict.projectName ? ` · ${conflict.projectName}` : ""}
                  {conflict.fixed ? " · date fixed" : ""}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-gray-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-gray-500">
                {String(conflict.status || "").replace("-", " ")}
              </span>
            </div>

            {conflict.options.length === 0 && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-100 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800" data-testid="leave-cover-none">
                <RiErrorWarningLine className="mt-0.5 shrink-0" />
                Nobody in {firstName(employee.name)}&apos;s position or department has room on {dayLabel(conflict.dueKey)}, and no day
                between {dayLabel(conflict.window.from)} and {dayLabel(conflict.window.to)} fits. Change it by hand or extend its deadline.
              </p>
            )}

            <div className="mt-2 space-y-1">
              {conflict.options.map((option) => {
                const value = optionValue(option);
                const text = optionText(option, employee.name);
                const active = selected === value;
                return (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2 py-1.5 ${
                      active ? "border-indigo-300 bg-indigo-50/60" : "border-gray-100 hover:bg-gray-50"
                    }`}
                    data-testid="leave-cover-option"
                    data-kind={option.kind}
                    data-value={value}
                  >
                    <input
                      type="radio"
                      name={`cover-${conflict.subTaskId}`}
                      checked={active}
                      onChange={() => setChoice((prev) => ({ ...prev, [conflict.subTaskId]: value }))}
                      className="mt-0.5 h-3.5 w-3.5 text-indigo-600"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-gray-800">
                        {option.kind === "reassign" ? (
                          <RiUserSharedLine className="text-indigo-500" />
                        ) : (
                          <RiCalendarScheduleLine className="text-indigo-500" />
                        )}
                        {text.title}
                        {conflict.recommended !== null && value === optionValue(conflict.options[conflict.recommended]) && (
                          <span className="rounded bg-green-100 px-1.5 text-[9px] font-bold uppercase text-green-700">Suggested</span>
                        )}
                        {option.mode === "capacity" && (
                          <span className="rounded bg-amber-100 px-1.5 text-[9px] font-bold uppercase text-amber-700" title="Uses more than 80% of the day">
                            Fills the day
                          </span>
                        )}
                      </span>
                      <span className="block text-[10px] text-gray-500">{text.detail}</span>
                    </span>
                  </label>
                );
              })}
              <label
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 ${
                  selected === LATER ? "border-gray-300 bg-gray-50" : "border-gray-100 hover:bg-gray-50"
                }`}
                data-testid="leave-cover-option"
                data-kind="later"
                data-value={LATER}
              >
                <input
                  type="radio"
                  name={`cover-${conflict.subTaskId}`}
                  checked={selected === LATER}
                  onChange={() => setChoice((prev) => ({ ...prev, [conflict.subTaskId]: LATER }))}
                  className="h-3.5 w-3.5"
                />
                <span className="text-[11px] font-medium text-gray-600">Leave it for now</span>
              </label>
            </div>
          </div>
        );
      })}

      {conflicts.length > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
          <p className="text-[11px] text-gray-500">
            {firstName(employee.name)} and anyone given work are notified. Moves are recorded with no penalty.
          </p>
          <button
            type="button"
            onClick={apply}
            disabled={actions.length === 0 || applyCover.isPending}
            className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="leave-cover-apply"
          >
            {applyCover.isPending
              ? "Applying…"
              : actions.length === 0
              ? "Nothing chosen"
              : `Apply ${actions.length} change${actions.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      {showHistory && history.length > 0 && (
        <div className="space-y-1.5" data-testid="leave-cover-history">
          {history.map((record) => (
            <CoverRecord key={record._id} record={record} vacationId={vacationId} employeeName={employee.name} />
          ))}
        </div>
      )}
    </div>
  );
};

const stamp = (date) =>
  new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// One applied cover, with Undo while anything in it can still go back
const CoverRecord = ({ record, vacationId, employeeName }) => {
  const undoCover = useUndoLeaveCover();
  const [confirming, setConfirming] = useState(false);
  const left = record.actions.filter((a) => !a.undone);
  const canUndo = record.undoable && ["applied", "partially_undone"].includes(record.status) && left.length > 0;

  const undo = () => {
    undoCover.mutate(
      { vacationId, coverId: record._id },
      {
        onSuccess: (result) => {
          setConfirming(false);
          const back = result.reverted || 0;
          const kept = result.skipped?.length || 0;
          if (back && !kept) toast.success(`Cover undone: ${back} task${back === 1 ? "" : "s"} put back`);
          else if (back) toast.success(`${back} put back; ${kept} left as ${kept === 1 ? "it is" : "they are"} (see below)`);
          else toast.error("Nothing could be put back (see below)");
        },
        onError: (err) => {
          setConfirming(false);
          toast.error(err?.message || "Could not undo the cover");
        },
      }
    );
  };

  return (
    <div className="rounded-lg border border-gray-100 bg-gray-50/60 px-2.5 py-2" data-testid="leave-cover-record" data-status={record.status}>
      <div className="flex items-start gap-1.5 text-[11px] text-gray-600">
        {record.status === "undone" ? (
          <RiArrowGoBackLine className="mt-0.5 shrink-0 text-gray-400" />
        ) : (
          <RiCheckLine className="mt-0.5 shrink-0 text-green-500" />
        )}
        <span className="min-w-0 flex-1">
          {record.appliedByName || "Someone"} arranged cover on {stamp(record.createdAt)}:{" "}
          {record.actions.map((a, i) => (
            <span key={String(a.subTask)} className={a.undone ? "text-gray-400 line-through" : ""}>
              {i ? ", " : ""}
              {a.kind === "move" ? `"${a.title}" to ${dayLabel(a.toKey)}` : `"${a.title}" to ${a.toUserName}`}
            </span>
          ))}
        </span>
        {canUndo && !confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex shrink-0 items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-bold text-gray-600 hover:border-indigo-200 hover:text-indigo-700"
            data-testid="leave-cover-undo"
          >
            <RiArrowGoBackLine /> Undo
          </button>
        )}
      </div>

      {confirming && (
        <div className="mt-2 rounded-md border border-amber-100 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900" data-testid="leave-cover-undo-confirm">
          <p>
            Put {left.length === 1 ? "this task" : `these ${left.length} tasks`} back as they were before the cover?{" "}
            {left.some((a) => a.kind === "reassign") ? `Work given to colleagues goes back to ${firstName(employeeName)}. ` : ""}
            If the leave still stands, they will clash with it again. Everyone affected is notified.
          </p>
          <div className="mt-1.5 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-gray-600 hover:bg-white"
            >
              Keep cover
            </button>
            <button
              type="button"
              onClick={undo}
              disabled={undoCover.isPending}
              className="rounded-md bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              data-testid="leave-cover-undo-yes"
            >
              {undoCover.isPending ? "Undoing…" : "Yes, undo"}
            </button>
          </div>
        </div>
      )}

      {record.undoneAt && (
        <p className="mt-1 pl-5 text-[10px] text-gray-500" data-testid="leave-cover-undone">
          {record.status === "undone" ? "Undone" : "Partly undone"} by {record.undoneByName || "someone"} on {stamp(record.undoneAt)}.
        </p>
      )}
      {record.undoSkipped?.length > 0 && (
        <ul className="mt-0.5 space-y-0.5 pl-5 text-[10px] text-amber-700" data-testid="leave-cover-undo-skipped">
          {record.undoSkipped.map((s) => (
            <li key={String(s.subTask)}>
              &quot;{s.title}&quot; stayed: {s.reason}.
            </li>
          ))}
        </ul>
      )}
      {!record.undoable && (
        <p className="mt-1 pl-5 text-[10px] text-gray-400">Arranged before undo was available: change these tasks by hand.</p>
      )}
    </div>
  );
};

export default LeaveCoverPanel;
