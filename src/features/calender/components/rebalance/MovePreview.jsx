import { useEffect, useMemo, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { addDays, format } from "date-fns";
import { IoClose } from "react-icons/io5";
import { HiSparkles } from "react-icons/hi2";
import { IoArrowUpOutline } from "react-icons/io5";
import { FiArrowRight, FiPause, FiPlay, FiRotateCcw } from "react-icons/fi";
import { useGetDailyLoad, useRebalancePreview } from "../../api";
import DayLoadBadge from "../DayLoadBadge";
import { getSubtaskStyle } from "../../../../utils/calendarStyles";
import PlanScope, { PLAN_SCOPE } from "./PlanScope";
import { changeReason, dayLabel, errorMessage, keyToDate, plural, shortDay } from "./helpers";
import { formatHoursShort } from "../../../../utils/workHours";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const toKey = (date) => format(date, "yyyy-MM-dd");
// Time on the first frame before anything moves, then between moves
const FIRST_DELAY = 1400;
const STEP_DELAY = 2800;

const VERDICT_TEXT = {
  safe: { text: "Safe to apply", style: "bg-emerald-100 text-emerald-700" },
  needs_review: { text: "Has risks to check", style: "bg-amber-100 text-amber-800" },
  partial: { text: "Only a partial fix", style: "bg-orange-100 text-orange-800" },
  not_possible: { text: "Cannot be fixed automatically", style: "bg-red-100 text-red-700" },
};

const isUrgent = (step) => step.items.some((c) => c.reasonCode === "urgent_first");

// Moves that belong together play together: a swap, or a stage with the stages
// it pushes. Overloaded days come first, then the reordering by deadline.
const buildSteps = (changes) => {
  const groups = new Map();
  changes.forEach((change) => {
    const follows = change.kind === "push" || change.reasonCode === "makes_room";
    const lead = (follows && change.causedBy) || change.subTaskId;
    if (!groups.has(lead)) groups.set(lead, []);
    groups.get(lead).push(change);
  });
  return [...groups.entries()]
    .map(([lead, items]) => ({
      lead,
      items: [...items].sort((a, b) => Number(b.subTaskId === lead) - Number(a.subTaskId === lead)),
    }))
    .sort(
      (a, b) =>
        Number(isUrgent(a)) - Number(isUrgent(b)) ||
        a.items[0].overloadedDay.localeCompare(b.items[0].overloadedDay)
    );
};

const STATUS_TEXT = {
  todo: "To Do",
  "in-progress": "In Progress",
  "on-hold": "On Hold",
  "re-work": "Re-work",
  paused: "Paused",
};

// Whole weeks covering the work shown and every move
const weeksToShow = (from, changes, busyDays) => {
  const keys = [...busyDays, ...changes.flatMap((c) => [c.fromDate, c.toDate])].sort();
  const first = keys[0] || from;
  const last = keys[keys.length - 1] || from;
  const start = addDays(keyToDate(first), -keyToDate(first).getDay());
  const days = [];
  for (let day = start; days.length < 14 || toKey(day) <= last || days.length % 7 !== 0; day = addDays(day, 1)) {
    days.push(toKey(day));
  }
  return days;
};

const statusOf = (load, capacity, comfort) => {
  if (capacity <= 0) return load > 0 ? "over" : "off";
  if (load > capacity) return "over";
  if (load > comfort) return "busy";
  return "ok";
};

const fullDate = (value) => (value ? format(new Date(value), "d MMM yyyy") : null);

// What the calendar shows when hovering a subtask
const hoverText = (item, parentDue) => {
  const due = fullDate(parentDue || item.parentTask?.dueDate);
  return [
    `Subtask: ${item.title}`,
    `Status: ${STATUS_TEXT[item.status] || "To Do"}`,
    item.parentTask?.title ? `Parent: ${item.parentTask.title}${due ? ` (due ${due})` : ""}` : null,
    item.project?.name ? `Project: ${item.project.name}` : null,
  ]
    .filter(Boolean)
    .join(" - ");
};

// The calendar's subtask chip: dot, title and status. Details are on hover.
const Chip = ({ item, dateKey, hover, className = "" }) => {
  const style = getSubtaskStyle({ ...item, dueDate: `${dateKey}T12:00:00` });
  // Background, border and dot carry the calendar's colors. The text is neutral:
  // the tinted text shades turn dark on dark in the dark theme.
  return (
    <div title={hover} className={`text-xs ${style.bg} ${style.border} border-2 rounded-md px-2 py-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-1">
          <span className={`h-[6px] w-[6px] flex-shrink-0 rounded-full ${style.dot}`} />
          <span className="truncate text-gray-800">{item.title}</span>
        </span>
        <span className="flex-shrink-0 text-[10px] italic text-gray-600">{STATUS_TEXT[item.status] || "To Do"}</span>
      </div>
    </div>
  );
};

const MovingCard = ({ change, item, dateKey, targetUserId, active, moved, still }) => {
  const others = (change.assignees || []).filter((p) => p.userId !== targetUserId);
  const chipItem = item || {
    title: change.title,
    status: change.status,
    parentTask: { title: change.parentTitle },
    project: {},
  };
  const hover = [
    hoverText(chipItem, change.deadline),
    others.length ? `With: ${others.map((p) => p.name).join(", ")}` : null,
    change.minutes > 0 ? `Time: ${formatHoursShort(change.minutes)}` : null,
    `Moves ${dayLabel(change.fromDate)} → ${dayLabel(change.toDate)}`,
  ]
    .filter(Boolean)
    .join(" - ");
  return (
    <motion.div
      layoutId={`move-${change.subTaskId}`}
      transition={{ duration: still ? 0 : 1.1, ease: [0.4, 0, 0.2, 1] }}
      data-testid="preview-moving"
      data-subtask-id={change.subTaskId}
      data-moved={moved}
      className={`relative rounded-md ${active ? "z-30 shadow-xl ring-2 ring-indigo-500" : "z-10 ring-1 ring-indigo-400"}`}
    >
      <Chip item={chipItem} dateKey={dateKey} hover={hover} />
    </motion.div>
  );
};

/**
 * Plays the suggested rebalance on a small calendar: each task flies from the
 * day it is on to the day it would move to, with the reason. Nothing is saved
 * here; "Review and apply" opens the Rebalance panel. With the calendar filtered
 * by project (`projects`, scope "selected") only their work moves, and the rest
 * of the day's work is one summary line.
 */
const MovePreview = ({ userId, name, projects = [], scope = PLAN_SCOPE.selected, onScopeChange, onClose, onReview }) => {
  const still = useReducedMotion();
  const projectIds = scope === PLAN_SCOPE.selected ? projects.map((p) => p._id) : [];
  const previewQuery = useRebalancePreview({ userId, projectIds });
  const data = previewQuery.data;
  const plan = data?.plan;
  const range = data?.window;
  // The tasks that stay put, so the days look like the calendar
  const loadQuery = useGetDailyLoad({
    userIds: [userId],
    from: range?.from,
    to: range?.to,
    items: true,
    enabled: Boolean(range),
  });

  const changes = useMemo(() => plan?.changes || [], [plan]);
  const steps = useMemo(() => buildSteps(changes), [changes]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const ready = Boolean(plan) && !loadQuery.isLoading;

  useEffect(() => {
    setStep(0);
    setPlaying(true);
  }, [data?.planKey]);

  useEffect(() => {
    if (!ready || !playing) return undefined;
    if (step >= steps.length) {
      setPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => setStep((s) => s + 1), step === 0 ? FIRST_DELAY : STEP_DELAY);
    return () => clearTimeout(timer);
  }, [ready, playing, step, steps.length]);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const goTo = (next) => {
    setPlaying(false);
    setStep(Math.min(Math.max(next, 0), steps.length));
  };
  const replay = () => {
    setStep(0);
    setPlaying(true);
  };

  const targetName = plan?.target?.name || name || "Employee";
  const applied = new Set(steps.slice(0, step).flatMap((s) => s.items.map((c) => c.subTaskId)));
  const current = step > 0 ? steps[step - 1] : null;
  const activeIds = new Set((current?.items || []).map((c) => c.subTaskId));
  const titleById = new Map(changes.map((c) => [c.subTaskId, c.title]));
  const movingIds = new Set(changes.map((c) => c.subTaskId));
  const loadDays = loadQuery.data?.people?.[0]?.days || [];
  const itemById = new Map(loadDays.flatMap((day) => (day.items || []).map((item) => [String(item._id), item])));
  const staying = new Map(
    loadDays.map((day) => [
      day.date,
      (day.items || []).filter((item) => item.dueDay === day.date && !movingIds.has(String(item._id))),
    ])
  );
  const before = new Map((plan?.before?.find((p) => p.userId === userId)?.days || []).map((d) => [d.date, d]));
  const after = new Map((plan?.after?.find((p) => p.userId === userId)?.days || []).map((d) => [d.date, d]));
  // What the server really planned with
  const limited = plan?.scope?.allProjects === false;
  const scopeIds = new Set((plan?.scope?.projects || []).map((p) => p._id));
  const isHidden = (item) => limited && !scopeIds.has(String(item.project?._id || ""));
  const done = ready && step >= steps.length;

  // The day's load as it stands at this step
  const loadOn = (key) => {
    if (done) return after.get(key)?.load ?? 0;
    let load = before.get(key)?.load ?? 0;
    changes.forEach((c) => {
      if (!applied.has(c.subTaskId) || !c.assignees?.some((p) => p.userId === userId)) return;
      if (c.fromDate === key) load -= c.minutes;
      if (c.toDate === key) load += c.minutes;
    });
    return Math.max(0, load);
  };

  const verdict = VERDICT_TEXT[plan?.verdict];
  const todayKey = toKey(new Date());
  const arrow = "h-8 w-8 rounded-full cursor-pointer hover:bg-gray-100 flexCenter transition-all duration-200 disabled:opacity-40";
  const toolbar = "flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50";

  let body;
  if (previewQuery.isError) {
    body = (
      <div className="m-auto py-24 text-center text-sm text-red-600">
        <p className="font-semibold">{errorMessage(previewQuery.error, "Could not work out a plan.")}</p>
        <button type="button" onClick={() => previewQuery.refetch()} className="mt-2 text-xs font-semibold underline">
          Try again
        </button>
      </div>
    );
  } else if (!ready) {
    body = (
      <div className="m-auto flex flex-col items-center gap-3 py-24 text-sm text-gray-500" data-testid="preview-loading">
        <HiSparkles className="animate-pulse text-4xl text-indigo-500" />
        <p>Checking deadlines and working out the best order…</p>
      </div>
    );
  } else {
    const busyDays = [...staying.entries()].filter(([key, items]) => key >= range.from && items.length).map(([key]) => key);
    body = (
      <>
        {/* What is happening now, where the calendar shows the workload strip */}
        <div
          className="flex min-h-[52px] flex-col justify-center border-b border-[#E6EBF5] px-4 py-2 text-xs"
          data-testid="preview-caption"
        >
          {!changes.length ? (
            <p className="font-semibold text-gray-700">
              {plan.unresolved?.length
                ? `Nothing ${limited ? "in the selected projects " : ""}can move safely, and some days stay over the limit.`
                : limited
                  ? "Nothing to move in the selected projects."
                  : `Nothing to move: ${targetName}'s schedule is already in a good order.`}
            </p>
          ) : current ? (
            <motion.ul
              key={step}
              initial={{ opacity: 0, y: still ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-1"
            >
              {current.items.map((change) => (
                <li key={change.subTaskId} className="flex flex-wrap items-center gap-x-2">
                  <span className="font-semibold text-gray-700">
                    {change.title}
                    {change.parentTitle ? ` · ${change.parentTitle}` : ""}
                    {change.projectName ? ` · ${change.projectName}` : ""}
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-indigo-600">
                    {dayLabel(change.fromDate)} <FiArrowRight /> {dayLabel(change.toDate)}
                  </span>
                  <span className="text-gray-500">{changeReason(change, targetName, (id) => titleById.get(id))}</span>
                </li>
              ))}
            </motion.ul>
          ) : (
            <p className="font-semibold text-gray-700">
              {targetName}&apos;s days as they are now. {plural(changes.length, "task")} will move.
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
          <div className="flex min-h-0 min-w-[760px] flex-1 flex-col">
            <div className="grid grid-cols-7 border-b border-[#E6EBF5]">
              {WEEKDAYS.map((d) => (
                <div key={d} className="h-10 flexCenter text-xs font-medium text-gray-500">
                  {d}
                </div>
              ))}
            </div>
            <LayoutGroup>
              <div className="grid min-h-0 flex-1 auto-rows-[minmax(200px,1fr)] grid-cols-7 overflow-y-auto">
                {weeksToShow(range.from, changes, busyDays).map((key) => {
                  const day = before.get(key);
                  const past = key < range.from;
                  const load = loadOn(key);
                  const status = day ? statusOf(load, day.capacity, day.comfort) : null;
                  const allStays = staying.get(key) || [];
                  const stays = allStays.filter((item) => !isHidden(item));
                  const hidden = allStays.filter(isHidden);
                  const here = changes.filter((c) => (applied.has(c.subTaskId) ? c.toDate : c.fromDate) === key);
                  return (
                    <div
                      key={key}
                      data-testid="preview-day"
                      data-date={key}
                      data-load={load}
                      className={`relative border border-[#E6EBF5] p-2 ${
                        status === "over" ? "bg-red-50/70" : key === todayKey ? "bg-blue-50" : ""
                      }`}
                    >
                      {day && !past && (
                        <div className="absolute left-2 top-2">
                          <DayLoadBadge day={{ ...day, load, status, count: allStays.length + here.length, dueCount: undefined }} name={targetName} projectFiltered={limited} />
                        </div>
                      )}
                      <div
                        className={`absolute right-2 top-1.5 h-6 w-6 rounded-full flexCenter text-[13px] font-medium ${
                          key === todayKey ? "bg-blue-500 text-white" : past ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {keyToDate(key).getDate()}
                      </div>
                      <div className="mt-8 flex flex-col gap-2">
                        {stays.map((item) => (
                          <Chip key={item._id} item={item} dateKey={key} hover={hoverText(item)} />
                        ))}
                        {here.map((change) => (
                          <MovingCard
                            key={change.subTaskId}
                            change={change}
                            item={itemById.get(change.subTaskId)}
                            dateKey={key}
                            targetUserId={userId}
                            active={activeIds.has(change.subTaskId)}
                            moved={applied.has(change.subTaskId)}
                            still={still}
                          />
                        ))}
                        {hidden.length > 0 && (
                          <div
                            data-testid="preview-other-projects"
                            title={hidden.map((item) => `${item.title} (${item.project?.name || "No project"})`).join(", ")}
                            className="rounded-md bg-gray-100 px-2 py-1 text-[11px] text-gray-500"
                          >
                            {plural(hidden.length, "task")} in other projects, not moved
                          </div>
                        )}
                        {/* Where a moved task was */}
                        {changes
                          .filter((c) => applied.has(c.subTaskId) && c.fromDate === key)
                          .map((change) => (
                            <motion.div
                              key={`ghost-${change.subTaskId}`}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: still ? 0 : 0.8 }}
                              title={change.title}
                              className="truncate rounded-lg border-2 border-dashed border-gray-200 px-2.5 py-1.5 text-[11px] text-gray-400"
                            >
                              {change.title} → {shortDay(change.toDate)}
                            </motion.div>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-[81] flex p-2 sm:p-3">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl"
        data-testid="move-preview"
        data-step={step}
        data-steps={steps.length}
        role="dialog"
        aria-modal="true"
        aria-label={`Preview of ${targetName}'s schedule changes`}
      >
        <div className="flex flex-shrink-0 items-center gap-3 border-b border-[#E6EBF5] px-4 py-3">
          <HiSparkles className="text-lg text-indigo-500" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-gray-800">{targetName}&apos;s schedule, rearranged</h2>
            <p className="truncate text-[11px] text-gray-500">
              A preview of what Rebalance suggests. Nothing changes until you apply it.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={arrow}>
            <IoClose className="text-lg text-gray-500" />
          </button>
        </div>

        <div className="flex-shrink-0 border-b border-[#E6EBF5] px-4 py-2">
          <PlanScope
            projects={projects}
            scope={scope}
            onScopeChange={onScopeChange}
            plan={plan}
            targetName={targetName}
          />
        </div>

        {/* Playback, where the calendar has its month arrows */}
        <div className="relative flex min-h-[48px] flex-shrink-0 items-center justify-center gap-x-4 border-b border-[#E6EBF5]">
          {steps.length > 0 && ready && (
            <>
              <button type="button" data-testid="preview-replay" onClick={replay} aria-label="Play again" title="Play again" className={arrow}>
                <FiRotateCcw className="text-base text-[#3F8CFF]" />
              </button>
              <button type="button" data-testid="preview-back" onClick={() => goTo(step - 1)} disabled={step === 0} aria-label="Previous move" className={arrow}>
                <IoArrowUpOutline className="-rotate-90 text-xl text-[#3F8CFF]" />
              </button>
              <span className="flexCenter w-[140px] font-medium text-gray-800">
                Move {step} of {steps.length}
              </span>
              <button type="button" data-testid="preview-next" onClick={() => goTo(step + 1)} disabled={done} aria-label="Next move" className={arrow}>
                <IoArrowUpOutline className="rotate-90 text-xl text-[#3F8CFF]" />
              </button>
              <button
                type="button"
                data-testid="preview-play"
                onClick={() => (done ? replay() : setPlaying((p) => !p))}
                aria-label={playing && !done ? "Pause" : "Play"}
                title={playing && !done ? "Pause" : "Play"}
                className={arrow}
              >
                {playing && !done ? <FiPause className="text-base text-[#3F8CFF]" /> : <FiPlay className="text-base text-[#3F8CFF]" />}
              </button>
            </>
          )}
        </div>
        {body}

        <div className="flex flex-shrink-0 items-center justify-end gap-2 border-t border-[#E6EBF5] px-4 py-3">
          {verdict && ready && (
            <span data-testid="preview-verdict" className={`mr-auto rounded-full px-2.5 py-1 text-[11px] font-bold ${verdict.style}`}>
              {verdict.text}
            </span>
          )}
          <button type="button" onClick={onClose} className={toolbar}>
            Close
          </button>
          <button
            type="button"
            data-testid="preview-review"
            onClick={onReview}
            disabled={!ready}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Review and apply
          </button>
        </div>
      </div>
    </div>
  );
};

export default MovePreview;
