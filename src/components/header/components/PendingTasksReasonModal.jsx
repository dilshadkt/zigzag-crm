import React, { useEffect, useMemo, useState } from "react";
import {
  MdArrowBack,
  MdCheck,
  MdCheckCircle,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdOpenInNew,
} from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { useSubmitPendingReason } from "../../../api/hooks";

const STATUS_LABELS = {
  todo: "To Do",
  "in-progress": "In Progress",
  "on-hold": "On Hold",
  "on-review": "On Review",
  "re-work": "Rework",
  approved: "Approved",
  "client-approved": "Client Approved",
  completed: "Completed",
};

const formatDate = (value) => {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getParentTitle = (task) =>
  task?.parentTask?.title || task?.parentTaskName || "Untitled task";

const getProjectName = (task) =>
  task?.project?.displayName || task?.project?.name || "No project";

const getTaskHref = (task) => {
  const projectId = task?.project?._id || task?.project;
  const parentTaskId = task?.parentTask?._id || task?.parentTask;
  if (projectId && parentTaskId) return `/projects/${projectId}/${parentTaskId}`;
  if (parentTaskId) return `/tasks/${parentTaskId}`;
  return `/tasks/${task?._id}`;
};

const StatusPill = ({ done }) => (
  <span
    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
      done ? "bg-emerald-50 text-emerald-600" : "bg-orange-50 text-orange-600"
    }`}
  >
    {done ? "Saved" : "Required"}
  </span>
);

const ProgressBar = ({ done, total, className = "" }) => (
  <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-200 ${className}`}>
    <div
      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
      style={{ width: `${total ? (done / total) * 100 : 0}%` }}
    />
  </div>
);

/*
 * Pending tasks need a reason before the shift can end.
 *
 * Desktop: task list on the left, details + reason on the right.
 * Mobile: a bottom sheet that shows one task at a time ("Task 2 of 3") with
 * "Save & next"; the back arrow opens the full list.
 *
 * Saved tasks drop out of the live `tasks` list after the refetch, so the modal
 * keeps its own copy of the list for the session. That keeps the progress
 * ("1 of 3 done") and lets someone go back and change a saved reason.
 */
const PendingTasksReasonModal = ({
  isOpen,
  onClose,
  onGlobalClose,
  tasks = [],
}) => {
  const [sessionTasks, setSessionTasks] = useState([]);
  const [savedReasons, setSavedReasons] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [mobileView, setMobileView] = useState("detail");

  useEffect(() => {
    if (!isOpen) {
      setSessionTasks([]);
      setSavedReasons({});
      setSelectedId(null);
      setMobileView("detail");
      return;
    }

    setSessionTasks((current) => {
      const live = new Map(tasks.map((task) => [task._id, task]));
      const known = new Set(current.map((task) => task._id));
      const merged = current.map((task) => live.get(task._id) || task);
      tasks.forEach((task) => {
        if (!known.has(task._id)) merged.push(task);
      });
      const unchanged =
        merged.length === current.length &&
        merged.every((task, index) => task === current[index]);
      return unchanged ? current : merged;
    });
  }, [isOpen, tasks]);

  const liveIds = useMemo(() => new Set(tasks.map((task) => task._id)), [tasks]);

  const isDone = (task) =>
    savedReasons[task._id] !== undefined ||
    Boolean(task.hasPendingReasonToday) ||
    !liveIds.has(task._id);

  const total = sessionTasks.length;
  const remainingCount = sessionTasks.filter((task) => !isDone(task)).length;
  const doneCount = total - remainingCount;

  useEffect(() => {
    if (!isOpen || sessionTasks.length === 0) return;
    setSelectedId((current) => {
      if (current && sessionTasks.some((task) => task._id === current)) return current;
      const firstUnsaved = sessionTasks.find(
        (task) => !task.hasPendingReasonToday && liveIds.has(task._id)
      );
      return firstUnsaved?._id || sessionTasks[0]._id;
    });
  }, [isOpen, sessionTasks, liveIds]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedIndex = Math.max(
    0,
    sessionTasks.findIndex((task) => task._id === selectedId)
  );
  const selectedTask = sessionTasks[selectedIndex] || null;

  // Next task that still needs a reason, searching forward from the current one.
  const findNextUnsaved = (fromId) => {
    const start = sessionTasks.findIndex((task) => task._id === fromId);
    for (let step = 1; step < sessionTasks.length; step += 1) {
      const task = sessionTasks[(start + step) % sessionTasks.length];
      if (task._id !== fromId && !isDone(task)) return task;
    }
    return null;
  };

  const selectTask = (id) => {
    setSelectedId(id);
    setMobileView("detail");
  };

  const handleSaved = (taskId, reason, goNext) => {
    setSavedReasons((current) => ({ ...current, [taskId]: reason }));
    if (!goNext) return;
    const next = findNextUnsaved(taskId);
    if (next) setSelectedId(next._id);
  };

  const goTo = (offset) => {
    const next = sessionTasks[selectedIndex + offset];
    if (next) setSelectedId(next._id);
  };

  const allDone = total > 0 && remainingCount === 0;

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-black/40 backdrop-blur-sm md:items-center md:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pending tasks"
        className="flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl md:h-[min(680px,90vh)] md:max-w-5xl md:flex-row md:rounded-2xl"
      >
        {/* ------------------------------------------------------------ list */}
        <aside
          className={`${
            mobileView === "list" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col bg-slate-50 md:flex md:w-[320px] md:flex-none md:border-r md:border-gray-100`}
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300 md:hidden" />
          <div className="border-b border-gray-100 px-5 pb-4 pt-3 md:pt-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  End of shift
                </p>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  Pending tasks
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="-mr-1.5 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 md:hidden"
                aria-label="Close"
              >
                <MdClose size={22} />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-slate-500">
                {allDone
                  ? "All reasons added"
                  : `${remainingCount} of ${total} still need a reason`}
              </span>
              <span className="font-semibold text-slate-700">
                {doneCount}/{total}
              </span>
            </div>
            <ProgressBar done={doneCount} total={total} className="mt-2" />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
            {total === 0 ? (
              <div className="rounded-xl bg-white px-4 py-8 text-center text-sm text-slate-500">
                No pending tasks
              </div>
            ) : (
              <div className="space-y-2">
                {sessionTasks.map((task, index) => {
                  const isSelected = task._id === selectedTask?._id;
                  const done = isDone(task);

                  return (
                    <button
                      key={task._id}
                      type="button"
                      onClick={() => selectTask(task._id)}
                      className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        isSelected
                          ? "border-blue-200 bg-white shadow-sm"
                          : "border-transparent bg-white hover:bg-white/80 md:bg-transparent"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          done
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {done ? <MdCheck size={14} /> : index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`break-words text-sm font-semibold leading-5 ${
                              isSelected ? "text-slate-900" : "text-slate-700"
                            }`}
                          >
                            {task.title || "Untitled subtask"}
                          </p>
                          <StatusPill done={done} />
                        </div>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {getParentTitle(task)}
                        </p>
                        {task.isOverdue && (
                          <p className="mt-1 text-[11px] font-medium text-red-600">
                            Overdue · was due {formatDate(task.dueDate)}
                          </p>
                        )}
                      </div>
                      <MdChevronRight
                        size={20}
                        className="mt-0.5 shrink-0 text-slate-300 md:hidden"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-gray-100 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
            <button
              type="button"
              onClick={onClose}
              className={`w-full rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                allDone
                  ? "bg-blue-600 text-white hover:bg-blue-500"
                  : "border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {allDone ? "Done" : "Close"}
            </button>
          </div>
        </aside>

        {/* ---------------------------------------------------------- detail */}
        <section
          className={`${
            mobileView === "detail" ? "flex" : "hidden"
          } min-h-0 min-w-0 flex-1 flex-col md:flex`}
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-300 md:hidden" />
          <div className="flex shrink-0 items-center gap-2 border-b border-gray-100 px-3 pb-3 pt-2 md:px-6 md:py-4">
            <button
              type="button"
              onClick={() => setMobileView("list")}
              className="rounded-full p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 md:hidden"
              aria-label="All pending tasks"
            >
              <MdArrowBack size={22} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 md:hidden">
                End of shift · Task {total ? selectedIndex + 1 : 0} of {total}
              </p>
              <h3 className="text-base font-semibold text-slate-900 md:text-lg">
                <span className="md:hidden">
                  {allDone
                    ? "All reasons added"
                    : `${remainingCount} reason${remainingCount === 1 ? "" : "s"} left`}
                </span>
                <span className="hidden md:inline">Task details</span>
              </h3>
              <p className="hidden text-sm text-slate-500 md:block">
                Review the work and explain why it is still pending today.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close"
            >
              <MdClose size={22} />
            </button>
          </div>
          <div className="shrink-0 px-4 pt-3 md:hidden">
            <ProgressBar done={doneCount} total={total} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6 md:py-5">
            {allDone && (
              <div className="mb-4 flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                <MdCheckCircle size={22} className="shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold text-emerald-700">
                    All reasons added
                  </p>
                  <p className="text-sm text-emerald-700/80">
                    You can close this and end your shift.
                  </p>
                </div>
              </div>
            )}
            {selectedTask ? (
              <TaskDetailsPanel
                key={selectedTask._id}
                task={selectedTask}
                savedReason={savedReasons[selectedTask._id]}
                done={isDone(selectedTask)}
                hasNext={Boolean(findNextUnsaved(selectedTask._id))}
                onSaved={handleSaved}
                onClose={onClose}
                onGlobalClose={onGlobalClose}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                {total === 0 ? "No pending tasks" : "Select a task to view details"}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-100 bg-slate-50/80 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6 md:py-4">
            <div className="flex items-center gap-1 md:hidden">
              <button
                type="button"
                onClick={() => goTo(-1)}
                disabled={selectedIndex <= 0}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
                aria-label="Previous task"
              >
                <MdChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => goTo(1)}
                disabled={selectedIndex >= total - 1}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
                aria-label="Next task"
              >
                <MdChevronRight size={20} />
              </button>
            </div>
            <p className="hidden text-sm text-slate-500 md:block">
              {allDone
                ? "All pending tasks have a reason."
                : `${remainingCount} reason${remainingCount === 1 ? "" : "s"} still required`}
            </p>
            <button
              type="button"
              onClick={onClose}
              className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
                allDone
                  ? "bg-blue-600 text-white hover:bg-blue-500"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {allDone ? "Done" : "Close"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

const DetailItem = ({ label, value }) => (
  <div className="min-w-0">
    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
      {label}
    </p>
    <p className="mt-0.5 break-words text-sm font-medium text-slate-800">
      {value || "—"}
    </p>
  </div>
);

const TaskDetailsPanel = ({
  task,
  savedReason,
  done,
  hasNext,
  onSaved,
  onClose,
  onGlobalClose,
}) => {
  const navigate = useNavigate();
  const initialReason = savedReason ?? task.pendingReasonToday ?? "";
  const [reason, setReason] = useState(initialReason);
  const [lastSaved, setLastSaved] = useState(done ? initialReason : null);
  const {
    mutate: submitReason,
    isPending: isSubmitting,
    isError,
    reset,
  } = useSubmitPendingReason(task._id);

  const trimmed = reason.trim();
  const isSaved = lastSaved !== null && trimmed === lastSaved.trim();
  const goNextAfterSave = hasNext && !isSaved;

  const assignees = Array.isArray(task.assignedTo)
    ? task.assignedTo
    : task.assignedTo
    ? [task.assignedTo]
    : [];

  const handleSave = () => {
    if (!trimmed || isSaved) return;
    const goNext = goNextAfterSave;
    submitReason(trimmed, {
      onSuccess: () => {
        setLastSaved(trimmed);
        onSaved(task._id, trimmed, goNext);
      },
    });
  };

  const handleOpenTask = () => {
    if (onGlobalClose) onGlobalClose();
    onClose();
    navigate(getTaskHref(task));
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wide text-blue-600">
            {getProjectName(task)}
          </p>
          <h4 className="mt-1 break-words text-lg font-semibold leading-snug text-slate-900 md:text-xl">
            {task.title || "Untitled subtask"}
          </h4>
          <p className="mt-1 break-words text-sm text-slate-500">
            Parent task: {getParentTitle(task)}
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenTask}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 md:px-3"
        >
          <span className="hidden sm:inline">Open task</span>
          <span className="sm:hidden">Open</span>
          <MdOpenInNew size={14} />
        </button>
      </div>

      {task.isOverdue && (
        <p className="mt-3 inline-flex self-start rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-600">
          Overdue · was due {formatDate(task.dueDate)}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 md:grid-cols-4 md:p-4">
        <DetailItem
          label="Status"
          value={STATUS_LABELS[task.status] || task.status}
        />
        <DetailItem
          label="Priority"
          value={
            task.priority
              ? task.priority.charAt(0).toUpperCase() + task.priority.slice(1)
              : "—"
          }
        />
        <DetailItem label="Due date" value={formatDate(task.dueDate)} />
        <DetailItem
          label="Assignees"
          value={
            assignees.length
              ? assignees
                  .map((person) =>
                    [person.firstName, person.lastName].filter(Boolean).join(" ")
                  )
                  .filter(Boolean)
                  .join(", ")
              : "Unassigned"
          }
        />
      </div>

      {task.description ? (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Description
          </p>
          <p className="mt-1 line-clamp-3 text-sm leading-6 text-slate-600 md:line-clamp-4">
            {task.description.replace(/<[^>]*>/g, "")}
          </p>
        </div>
      ) : null}

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor={`pending-reason-${task._id}`}
            className="text-sm font-semibold text-slate-800"
          >
            Reason for pending
          </label>
          <StatusPill done={isSaved} />
        </div>
        <textarea
          id={`pending-reason-${task._id}`}
          rows={4}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            if (isError) reset();
          }}
          placeholder="Explain why this work is still pending today..."
          className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 md:text-sm"
        />
        {isError && (
          <p className="mt-2 text-sm text-red-600">
            Could not save the reason. Please try again.
          </p>
        )}
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSubmitting || !trimmed || isSaved}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed md:w-auto md:py-2.5 ${
              isSaved
                ? "bg-emerald-600"
                : "bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
            }`}
          >
            {isSubmitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : isSaved ? (
              <>
                <MdCheck size={16} />
                Saved
              </>
            ) : goNextAfterSave ? (
              <>
                Save & next
                <MdChevronRight size={18} />
              </>
            ) : (
              "Save reason"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PendingTasksReasonModal;
