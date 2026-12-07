import React, { useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { IoClose, IoCheckmark } from "react-icons/io5";
import {
  useRequestOvertime,
  apiErrorMessage,
} from "../../../features/attendance/hooks/useAttendanceMutations";

const DONE_STATUSES = ["on-review", "approved", "completed", "client-approved"];
const isObjectId = (id) => /^[a-f\d]{24}$/i.test(String(id || ""));

const projectName = (task) =>
  task?.project?.displayName || task?.project?.name || task?.projectName || "";

/** Today's unfinished work: due today, overdue, in progress and rework, once each. */
const pendingTasksOf = (todaySubTasks) => {
  const seen = new Set();
  return [
    ...(todaySubTasks?.subTasks || []),
    ...(todaySubTasks?.overdue || []),
    ...(todaySubTasks?.inProgress || []),
    ...(todaySubTasks?.reworkSubTasks || []),
  ].filter((task) => {
    const id = String(task?._id || "");
    // The today endpoint falls back to sample rows when it fails: never offer those
    if (!isObjectId(id) || seen.has(id) || DONE_STATUSES.includes(task.status)) return false;
    seen.add(id);
    return true;
  });
};

/** One tickable row in the work list. */
const CheckRow = ({ checked, onToggle, title, subtitle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={checked}
    className={`flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-colors ${
      checked ? "border-violet-300 bg-violet-50" : "border-gray-100 hover:bg-gray-50"
    }`}
  >
    <span
      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
        checked ? "border-violet-600 bg-violet-600 text-white" : "border-gray-300"
      }`}
    >
      {checked && <IoCheckmark className="h-3 w-3" />}
    </span>
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium text-gray-800">{title}</span>
      {subtitle && <span className="block truncate text-xs text-gray-400">{subtitle}</span>}
    </span>
  </button>
);

/**
 * Asks HR / an admin for overtime. The employee picks the tasks they will work
 * on, or describes other work that is not in their task list; the time after
 * office end counts only if the request is approved.
 */
const OvertimeRequestModal = ({ isOpen, onClose, todaySubTasks, onSent }) => {
  const [selected, setSelected] = useState(() => new Set());
  const [note, setNote] = useState("");
  const [otherChosen, setOtherChosen] = useState(false);
  const [otherWork, setOtherWork] = useState("");
  const requestMutation = useRequestOvertime();
  const tasks = useMemo(() => pendingTasksOf(todaySubTasks), [todaySubTasks]);

  if (!isOpen) return null;

  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // With no pending tasks, "other work" is the only way to ask, so it is on
  const otherOn = otherChosen || tasks.length === 0;
  const otherText = otherOn ? otherWork.trim() : "";
  const itemCount = selected.size + (otherText ? 1 : 0);
  const canSend = itemCount > 0 && note.trim().length > 0 && !requestMutation.isPending;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSend) return;
    try {
      await requestMutation.mutateAsync({
        plannedTasks: [...selected],
        otherWork: otherText,
        note: note.trim(),
      });
      toast.success("Overtime request sent to HR");
      setSelected(new Set());
      setNote("");
      setOtherChosen(false);
      setOtherWork("");
      onSent?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not send the overtime request"));
    }
  };

  return (
    <div className="fixed inset-0 z-[1060] flex items-center justify-center bg-black/45 px-4">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-labelledby="overtime-request-title"
        className="flex max-h-[85vh] w-full max-w-[440px] flex-col rounded-3xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h3 id="overtime-request-title" className="text-lg font-semibold text-gray-900">
              Request overtime
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              Time after office end counts only if HR or an admin approves this request.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-600"
            aria-label="Close"
          >
            <IoClose className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            What will you work on?
          </p>
          {tasks.length === 0 && (
            <p className="mb-2 rounded-xl bg-gray-50 p-3 text-xs text-gray-500">
              You have no pending tasks for today. Describe the work you plan to do below.
            </p>
          )}
          <ul className="space-y-1.5">
            {tasks.map((task) => {
              const id = String(task._id);
              return (
                <li key={id}>
                  <CheckRow
                    checked={selected.has(id)}
                    onToggle={() => toggle(id)}
                    title={task.title || "Untitled task"}
                    subtitle={projectName(task)}
                  />
                </li>
              );
            })}
            {tasks.length > 0 && (
              <li>
                <CheckRow
                  checked={otherChosen}
                  onToggle={() => setOtherChosen((on) => !on)}
                  title="Something else"
                  subtitle="Work that is not in my task list"
                />
              </li>
            )}
          </ul>

          {otherOn && (
            <label className="mt-3 block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                Describe the other work
              </span>
              <input
                type="text"
                value={otherWork}
                onChange={(e) => setOtherWork(e.target.value)}
                maxLength={500}
                placeholder="For example: client call, server fix, month-end report"
                className="w-full rounded-xl border border-gray-200 p-2.5 text-sm outline-none focus:border-violet-400"
              />
            </label>
          )}

          <label className="mt-4 block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
              Why is overtime needed?
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="For example: client deadline tomorrow morning"
              className="w-full resize-none rounded-xl border border-gray-200 p-2.5 text-sm outline-none focus:border-violet-400"
            />
          </label>
        </div>

        <div className="flex gap-2 border-t border-gray-100 p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-gray-100 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSend}
            className="flex-1 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
          >
            {requestMutation.isPending ? "Sending..." : `Send request${itemCount ? ` (${itemCount})` : ""}`}
          </button>
        </div>
      </form>
    </div>
  );
};

export default OvertimeRequestModal;
