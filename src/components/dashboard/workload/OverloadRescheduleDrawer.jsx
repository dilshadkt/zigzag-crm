import React, { useState, useCallback, useEffect } from "react";
import { formatDuration, formatHoursShort } from "../../../utils/workHours";
import { format, addDays } from "date-fns";
import { IoClose } from "react-icons/io5";
import { MdDragIndicator, MdCalendarToday, MdWarning, MdCheckCircle } from "react-icons/md";
import { FiCalendar, FiArrowRight, FiClock, FiAlertTriangle, FiShuffle } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useTodayTasks } from "../../../api/hooks/dashboard";
import { useQueryClient } from "@tanstack/react-query";
import apiClient from "../../../api/client";
import RebalancePanel from "../../../features/calender/components/rebalance/RebalancePanel";

// Helper: Generate next N days
const getNextDays = (count = 14) => {
  return Array.from({ length: count }, (_, i) => addDays(new Date(), i + 1));
};

// Priority badge colors
const PRIORITY_STYLES = {
  High: "bg-red-100 text-red-700 border-red-200",
  Medium: "bg-amber-100 text-amber-700 border-amber-200",
  Low: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

const fmtDay = (value) => format(new Date(value), "MMM d, yyyy");
const fmtKey = (key) => format(new Date(`${key}T12:00:00`), "EEE, MMM d");

const DraggableTaskCard = ({ task, onDragStart, onDragEnd, isHighlighted }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragStart = (e) => {
    setIsDragging(true);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("taskId", task._id);
    e.dataTransfer.setData("taskType", task.type || "task");
    onDragStart(task);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
    if (onDragEnd) onDragEnd();
  };

  const priority = task.priority || "Medium";
  const priorityStyle = PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium;

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      className={`group relative flex items-start gap-3 p-3 rounded-xl border-2 cursor-grab active:cursor-grabbing
        transition-all duration-200 select-none
        ${isDragging
          ? "opacity-50 scale-95 border-dashed border-blue-400 bg-blue-50 shadow-none"
          : isHighlighted
            ? "bg-amber-50 border-amber-300 shadow-md ring-2 ring-amber-200 ring-offset-1 z-10"
            : "bg-white border-gray-100 hover:border-blue-200 hover:shadow-md shadow-sm"
        }`}
    >
      {/* Drag Handle */}
      <div className="flex-shrink-0 mt-0.5 text-gray-300 group-hover:text-blue-400 transition-colors">
        <MdDragIndicator className="text-xl" />
      </div>

      <div className="flex-1 min-w-0">
        {/* Task title */}
        <p className="text-sm font-semibold text-gray-800 line-clamp-2 leading-tight">
          {task.title || task.name || "Unnamed Task"}
        </p>

        {/* Meta row */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${priorityStyle}`}>
            {priority}
          </span>
          {task.dueDate && (
            <span className="text-[10px] text-gray-500 flex items-center gap-1">
              <FiClock className="text-gray-400" />
              {format(new Date(task.dueDate), "MMM d")}
            </span>
          )}
          {task.type === "subtask" && (
            <span className="text-[10px] bg-purple-50 text-purple-600 border border-purple-200 px-2 py-0.5 rounded-full font-medium">
              Subtask
            </span>
          )}
        </div>
      </div>

      {/* Drag hint */}
      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        <FiArrowRight className="text-blue-400 text-sm" />
      </div>
    </div>
  );
};

/**
 * One future day as a drop target. `day` is the employee's load for that day
 * from /calendar/load, in minutes: work on the day, capacity (their working
 * minutes; 0 on a day off or full leave, half on a half-day leave) and the
 * comfortable 80% target. The load is read again after each move, so work moved
 * here in this session is already in it.
 */
const CalendarDropZone = ({ date, onDrop, rescheduledTasks = [], day, draggingTask }) => {
  const [dragOver, setDragOver] = useState(false);

  // Without the day's load (still loading or failed) the day is left open
  const capacity = day ? day.capacity : null;
  const comfort = day ? day.comfort : null;
  const existingTasks = day?.items || [];
  const existingCount = day?.count ?? existingTasks.length;
  const load = day ? day.load : 0;

  const unavailable = capacity !== null && capacity <= 0;
  const unavailableLabel = day?.offDay ? "Day off" : "On leave";
  const isFull = unavailable || (capacity !== null && load >= capacity);
  // Past the comfortable target: more work makes the day tight
  const isNearFull = !isFull && comfort !== null && load >= comfort;
  const timeLeft = capacity !== null ? Math.max(0, capacity - load) : null;

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = isFull ? "none" : "move";
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (isFull) return; // Block drop on full days and days the person is out
    const taskId = e.dataTransfer.getData("taskId");
    const taskType = e.dataTransfer.getData("taskType");
    if (taskId) {
      onDrop(taskId, taskType, date);
    }
  };

  const hasRescheduled = rescheduledTasks.length > 0;

  // Style logic
  let containerClass = "relative rounded-xl border-2 transition-all duration-200 min-h-[72px] p-2.5 ";
  if (isFull) {
    containerClass += "border-gray-200 bg-gray-50 cursor-not-allowed opacity-70";
  } else if (dragOver) {
    containerClass += "border-blue-400 bg-blue-50 shadow-lg shadow-blue-100 scale-[1.02] cursor-copy";
  } else if (hasRescheduled) {
    containerClass += "border-emerald-300 bg-emerald-50 cursor-pointer";
  } else if (isNearFull) {
    containerClass += "border-amber-200 bg-amber-50/40 cursor-pointer hover:border-amber-300";
  } else {
    containerClass += "border-gray-100 bg-white hover:border-blue-200 hover:bg-blue-50/30 cursor-pointer";
  }

  const dateColor = isFull ? "text-gray-400" : dragOver ? "text-blue-600" : hasRescheduled ? "text-emerald-700" : "text-gray-500";
  const numColor = isFull ? "text-gray-400" : dragOver ? "text-blue-700" : hasRescheduled ? "text-emerald-800" : "text-gray-800";

  const tooltip = unavailable
    ? `${unavailableLabel}: no tasks can be planned`
    : capacity === null
      ? "Workload not loaded"
      : isFull
        ? `This day is full (${formatDuration(load)} of ${formatDuration(capacity)})`
        : `${formatDuration(timeLeft)} free · ${formatDuration(load)} planned · comfortable up to ${formatDuration(comfort)}`;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={containerClass}
      title={tooltip}
      data-testid={`drop-${format(date, "yyyy-MM-dd")}`}
      data-capacity-state={unavailable ? "unavailable" : isFull ? "full" : isNearFull ? "near" : "open"}
    >
      {/* Date header */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5">
          <span className={`text-xs font-bold ${dateColor}`}>{format(date, "EEE")}</span>
          <span className={`text-sm font-extrabold ${numColor}`}>{format(date, "d")}</span>
          <span className={`text-[10px] ${isFull ? "text-gray-400" : hasRescheduled ? "text-emerald-600" : "text-gray-400"}`}>
            {format(date, "MMM")}
          </span>
        </div>

        {/* Right badge: capacity or rescheduled count */}
        <div className="flex items-center gap-1">
          {hasRescheduled && (
            <span className="text-[10px] bg-emerald-500 text-white font-bold px-1.5 py-0.5 rounded-full">
              +{rescheduledTasks.length}
            </span>
          )}
          {unavailable ? (
            <span className="text-[9px] bg-gray-200 text-gray-600 font-bold px-1.5 py-0.5 rounded-full">
              {unavailableLabel}
            </span>
          ) : isFull ? (
            <span className="text-[9px] bg-red-100 text-red-600 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
              🔒 Full
            </span>
          ) : isNearFull ? (
            <span className="text-[9px] bg-amber-100 text-amber-700 font-bold px-1.5 py-0.5 rounded-full">
              {formatHoursShort(timeLeft)} left
            </span>
          ) : load > 0 && capacity !== null ? (
            <span className="text-[9px] bg-blue-50 text-blue-500 font-medium px-1.5 py-0.5 rounded-full">
              {formatHoursShort(load)}/{formatHoursShort(capacity)}
            </span>
          ) : null}
        </div>
      </div>

      {day?.leave && day.leave !== "full" && (
        <p className="text-[9px] text-gray-500 mb-1">Half-day leave: {formatDuration(capacity)}</p>
      )}

      {/* Body content */}
      <div className="flex-1 flex flex-col justify-end">
        {isFull ? (
          <div className="flex items-center justify-center py-1.5 border border-dashed border-gray-300 rounded-lg bg-gray-100/60 mt-1">
            <span className="text-[10px] text-gray-400 font-semibold">
              {unavailable ? "Not available" : "At capacity"}
            </span>
          </div>
        ) : dragOver ? (
          <div className="flex items-center justify-center py-1.5 border-2 border-dashed border-blue-300 rounded-lg bg-blue-100/60 mt-1">
            <span className="text-xs text-blue-600 font-semibold">Drop here ✓</span>
          </div>
        ) : hasRescheduled ? (
          <div className="space-y-1 mt-1">
            {rescheduledTasks.map((task, i) => (
              <div key={i} className="flex items-center gap-1.5 bg-emerald-100 rounded-lg px-2 py-1">
                <MdCheckCircle className="text-emerald-500 text-xs flex-shrink-0" />
                <span className="text-[10px] text-emerald-800 font-medium truncate">{task.title || "Task"}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center py-1 mt-1">
            <span className={`text-[10px] font-medium ${isNearFull ? "text-amber-400" : "text-gray-300"}`}>
              {isNearFull ? "Near the limit" : "Drag task here"}
            </span>
          </div>
        )}

        {/* Existing tasks as small squares */}
        {!isFull && !dragOver && !hasRescheduled && existingCount > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {existingTasks.map((task, i) => {
              const projectId = typeof task.project === "object" ? task.project?._id : task.project;
              const parentId = typeof task.parentTask === "object" ? task.parentTask?._id : task.parentTask;
              const handleClick = (e) => {
                e.stopPropagation();
                if (projectId && parentId) {
                  window.open(`/projects/${projectId}/${parentId}?subTaskId=${task._id}`, "_blank");
                }
              };

              const draggedParentId = draggingTask?.parentTask ? (typeof draggingTask.parentTask === 'object' ? draggingTask.parentTask._id : draggingTask.parentTask) : null;
              const isSibling = draggedParentId && parentId && draggedParentId === parentId;
              const isSubsequent = isSibling && draggingTask && (task.order || 0) > (draggingTask.order || 0);

              // Priority colors
              let colorClass = "bg-gray-300";
              if (task.priority === "High") colorClass = "bg-red-400";
              else if (task.priority === "Medium") colorClass = "bg-amber-400";
              else if (task.priority === "Low") colorClass = "bg-emerald-400";

              if (isSubsequent) {
                colorClass = "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)] animate-pulse border-2 border-amber-500";
              }

              return (
                <div
                  key={task._id || i}
                  onClick={handleClick}
                  title={task.title || "Task"}
                  className={`w-3 h-3 rounded-[3px] cursor-pointer hover:opacity-80 transition-all ${colorClass}`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const OWNER_STYLES = {
  over: "bg-red-100 text-red-700 border-red-200",
  busy: "bg-amber-100 text-amber-800 border-amber-200",
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  off: "bg-gray-100 text-gray-600 border-gray-200",
};

// A person's working time on the day their work would land, e.g. "Ameen · 9h/8h"
const OwnerLoadChip = ({ owner }) => {
  const away = owner.offDay ? "day off" : owner.leave === "full" ? "on leave" : null;
  const style = OWNER_STYLES[owner.status] || OWNER_STYLES.ok;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold border rounded-full px-2 py-0.5 ${style}`}
      title={`${owner.name} on ${fmtKey(owner.date)}: ${formatDuration(owner.loadAfter)} of work with this one${
        owner.minutes ? ` (this task about ${formatDuration(owner.minutes)})` : ""
      }, ${formatDuration(owner.capacity)} working day`}
    >
      {owner.name} · {away || `${formatHoursShort(owner.loadAfter)}/${formatHoursShort(owner.capacity)}`}
    </span>
  );
};

const isOverloaded = (owner) => owner.status === "over";

const OverloadRescheduleDrawer = ({ isOpen, onClose, employee, dailyLimit }) => {
  const queryClient = useQueryClient();
  const [draggingTask, setDraggingTask] = useState(null);
  const [rescheduledMap, setRescheduledMap] = useState({}); // { dateStr: [task] }
  const [removedTaskIds, setRemovedTaskIds] = useState(new Set());
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [successCount, setSuccessCount] = useState(0);
  const [dayLoad, setDayLoad] = useState({}); // { dateStr: day from /calendar/load }
  const [capacityLoading, setCapacityLoading] = useState(false);
  const [pendingDrop, setPendingDrop] = useState(null);
  const [confirmExtend, setConfirmExtend] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const futureDays = getNextDays(14);

  const employeeName = employee?.name ||
    `${employee?.firstName || ""} ${employee?.lastName || ""}`.trim() ||
    "Employee";

  // Employee's load for the next 14 days, read when the drawer opens and again
  // after each move (the server counts the moved work at its real time).
  const [loadVersion, setLoadVersion] = useState(0);
  useEffect(() => {
    if (!isOpen || !employee?._id) return;
    const fetchCapacity = async () => {
      setCapacityLoading(true);
      try {
        const res = await apiClient.get("/calendar/load", {
          params: {
            userIds: employee._id,
            from: format(futureDays[0], "yyyy-MM-dd"),
            to: format(futureDays[futureDays.length - 1], "yyyy-MM-dd"),
            items: 1,
          },
        });
        const person = res.data?.people?.[0];
        const byDay = {};
        (person?.days || []).forEach((day) => {
          byDay[day.date] = day;
        });
        setDayLoad(byDay);
      } catch (err) {
        console.warn("Could not fetch capacity data:", err);
      } finally {
        setCapacityLoading(false);
      }
    };
    fetchCapacity();
  }, [isOpen, employee?._id, loadVersion]);

  const { data: todayTasksData, isLoading } = useTodayTasks(
    isOpen ? employee?._id : null
  );

  // Only show subtasks — matches the workload card's today_task_count which is subtask-based
  const allTodayItems = React.useMemo(() => {
    const subtasks = (todayTasksData?.subTasks || []).map(s => ({ ...s, type: "subtask" }));
    const reworkSubtasks = (todayTasksData?.reworkSubTasks || []).map(s => ({ ...s, type: "subtask", isRework: true }));
    return [...subtasks, ...reworkSubtasks];
  }, [todayTasksData]);

  // Filter out already rescheduled items
  const availableTasks = allTodayItems.filter(t => !removedTaskIds.has(t._id));
  const todayCount = availableTasks.length;
  const isStillOverloaded = todayCount > dailyLimit;

  const executeReschedule = async (taskId, targetDate, shiftSubsequent = false, extendParentDeadline = false) => {
    const task = availableTasks.find(t => t._id === taskId);
    if (!task) return;

    const dateStr = format(targetDate, "yyyy-MM-dd");
    setIsRescheduling(true);
    setPendingDrop(null);
    setConfirmExtend(false);

    try {
      const res = await apiClient.put(`/subtasks/${taskId}/schedule`, {
        startDate: dateStr,
        dueDate: dateStr,
        shiftSubsequent,
        extendParentDeadline,
        // A workload decision by management: recorded, nobody is penalised
        reasonType: "management_priority",
        reason: `Workload rebalance: ${employeeName} was over the daily task limit`,
      });

      // Update local state
      setRemovedTaskIds(prev => new Set([...prev, taskId]));
      setRescheduledMap(prev => {
        const existing = prev[dateStr] || [];
        return { ...prev, [dateStr]: [...existing, task] };
      });
      setSuccessCount(prev => prev + 1);
      setLoadVersion((v) => v + 1);

      const shifted = res.data?.shiftedSubTasks?.length || 0;
      if (shifted > 0 || res.data?.parentTaskImpact) {
        toast.success(
          [
            shifted > 0 ? `${shifted} later stage${shifted === 1 ? "" : "s"} moved` : null,
            res.data?.parentTaskImpact
              ? `main task deadline now ${fmtDay(res.data.parentTaskImpact.newDueDate)}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")
        );
      }

      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ["todayTasks", employee._id] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["calendarData"] });
      queryClient.invalidateQueries({ queryKey: ["dailyLoad"] });
      queryClient.invalidateQueries({ queryKey: ["employeesTodayStatus"] });
    } catch (err) {
      console.error("Failed to reschedule task:", err);
      // apiClient rejects with the response body
      toast.error(err?.message || err?.response?.data?.message || "Could not move the task. Please try again.");
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleDrop = useCallback(async (taskId, taskType, targetDate) => {
    const dateStr = format(targetDate, "yyyy-MM-dd");

    // What the move would do to later stages, their owners and the main deadline
    try {
      const res = await apiClient.get(`/subtasks/${taskId}/reschedule-impact?newDueDate=${dateStr}`);
      const impact = res.data;
      const needsDecision =
        impact.success &&
        ((impact.affectedSubTasks || []).length > 0 || impact.parentTaskImpactMoveOnly);
      if (needsDecision) {
        setConfirmExtend(false);
        setPendingDrop({ taskId, targetDate, impact });
        return;
      }
    } catch (err) {
      console.warn("Failed to check reschedule impact:", err);
    }

    // Nothing else is affected
    executeReschedule(taskId, targetDate, false);
  }, [availableTasks, employee?._id, queryClient]);


  // Reset state when closed
  const handleClose = () => {
    setRemovedTaskIds(new Set());
    setRescheduledMap({});
    setSuccessCount(0);
    setDayLoad({});
    setDraggingTask(null);
    setPendingDrop(null);
    setConfirmExtend(false);
    setPlanOpen(false);
    onClose();
  };

  if (!isOpen) return null;

  const impact = pendingDrop?.impact;
  const affected = impact?.affectedSubTasks || [];
  const shiftExtension = impact?.parentTaskImpact || null;
  const moveOnlyExtension = impact?.parentTaskImpactMoveOnly || null;
  const overloadedOwners = affected.flatMap((st) => (st.owners || []).filter(isOverloaded));
  const moveOnlyBlocked = Boolean(moveOnlyExtension) && !confirmExtend;
  const shiftBlocked = Boolean(shiftExtension) && !confirmExtend;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] transition-opacity duration-300"
        onClick={handleClose}
      />

      {/* Drawer */}
      <div
        className="fixed right-0 top-0 h-full z-[61] flex flex-col bg-white shadow-2xl
          w-full max-w-3xl transition-transform duration-300 ease-out"
        style={{ transform: isOpen ? "translateX(0)" : "translateX(100%)" }}
      >
        {/* Header */}
        <div className="flex-shrink-0 relative overflow-hidden">
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-r from-rose-500 via-red-500 to-orange-500" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.15),transparent_60%)]" />

          <div className="relative p-5 pb-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <FiAlertTriangle className="text-white text-xl" />
                </div>
                <div>
                  <h2 className="text-white font-bold text-lg leading-tight">
                    Overload Reschedule
                  </h2>
                  <p className="text-white/80 text-xs mt-0.5">
                    {employeeName} · {todayCount} tasks today · Limit: {dailyLimit}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="drawer-suggest-plan"
                  onClick={() => setPlanOpen(true)}
                  title="Let the planner suggest moves for the next 30 days; nothing changes until you apply"
                  className="h-8 px-3 bg-white/20 hover:bg-white/30 rounded-lg flex items-center gap-1.5
                    text-white text-xs font-semibold transition-colors backdrop-blur-sm"
                >
                  <FiShuffle /> Suggest a full plan
                </button>
                <button
                  onClick={handleClose}
                  className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center
                    text-white transition-colors backdrop-blur-sm"
                >
                  <IoClose className="text-lg" />
                </button>
              </div>
            </div>

            {/* Stats row */}
            <div className="flex items-center gap-3 mt-4">
              <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-lg px-3 py-1.5">
                <MdWarning className="text-yellow-300 text-sm" />
                <span className="text-white text-xs font-semibold">
                  {todayCount > dailyLimit ? `${todayCount - dailyLimit} over limit` : "Within limit ✓"}
                </span>
              </div>
              {successCount > 0 && (
                <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-lg px-3 py-1.5">
                  <MdCheckCircle className="text-emerald-300 text-sm" />
                  <span className="text-white text-xs font-semibold">
                    {successCount} rescheduled
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Instruction banner */}
        <div className="flex-shrink-0 bg-amber-50 border-b border-amber-100 px-5 py-2.5 flex items-center gap-2">
          <MdDragIndicator className="text-amber-500 text-base flex-shrink-0" />
          <p className="text-xs text-amber-700 font-medium">
            Drag tasks from the left panel and drop them onto a future date to reschedule
          </p>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* LEFT: Today's tasks */}
          <div className="w-[42%] flex-shrink-0 flex flex-col border-r border-gray-100 overflow-hidden">
            <div className="flex-shrink-0 px-4 py-3 bg-gray-50 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <FiCalendar className="text-gray-500 text-sm" />
                <span className="text-sm font-bold text-gray-700">Today's Tasks</span>
                <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full
                  ${isStillOverloaded ? "bg-red-100 text-red-600" : "bg-emerald-100 text-emerald-600"}`}>
                  {todayCount} / {dailyLimit}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {isLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="h-16 rounded-xl bg-gray-100 animate-pulse" />
                  ))}
                </div>
              ) : availableTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-8">
                  <MdCheckCircle className="text-4xl text-emerald-400 mb-2" />
                  <p className="text-sm font-semibold text-emerald-600">All tasks rescheduled!</p>
                  <p className="text-xs text-gray-500 mt-1">Workload is now manageable</p>
                </div>
              ) : (
                availableTasks.map((task) => {
                  const draggedParentId = draggingTask?.parentTask ? (typeof draggingTask.parentTask === 'object' ? draggingTask.parentTask._id : draggingTask.parentTask) : null;
                  const taskParentId = task.parentTask ? (typeof task.parentTask === 'object' ? task.parentTask._id : task.parentTask) : null;
                  const isSibling = draggedParentId && taskParentId && draggedParentId === taskParentId;
                  const isSubsequent = isSibling && (task.order || 0) > (draggingTask.order || 0);

                  return (
                    <DraggableTaskCard
                      key={task._id}
                      task={task}
                      onDragStart={setDraggingTask}
                      onDragEnd={() => setDraggingTask(null)}
                      isHighlighted={isSubsequent}
                    />
                  );
                })
              )}
            </div>

            {/* Overload indicator */}
            {isStillOverloaded && (
              <div className="flex-shrink-0 p-3 bg-red-50 border-t border-red-100">
                <div className="flex items-center gap-2">
                  <span className="text-xl">⚠️</span>
                  <div>
                    <p className="text-xs font-bold text-red-700">Still Overloaded</p>
                    <p className="text-[10px] text-red-500">
                      Drag {todayCount - dailyLimit} more task{todayCount - dailyLimit !== 1 ? "s" : ""} to future dates
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Calendar drop zones */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-shrink-0 px-4 py-3 bg-gray-50 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <MdCalendarToday className="text-gray-500 text-sm" />
                <span className="text-sm font-bold text-gray-700">Reschedule To</span>
                <span className="ml-auto text-xs text-gray-400 font-medium">
                  {capacityLoading ? "Loading…" : "Next 14 days"}
                </span>
              </div>
              {/* Legend */}
              <div className="flex items-center gap-3 mt-2">
                <span className="flex items-center gap-1 text-[10px] text-gray-500">
                  <span className="w-2 h-2 rounded-full bg-blue-400 inline-block" />Available
                </span>
                <span className="flex items-center gap-1 text-[10px] text-gray-500">
                  <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />Near the limit
                </span>
                <span className="flex items-center gap-1 text-[10px] text-gray-500">
                  <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />Full
                </span>
                <span className="flex items-center gap-1 text-[10px] text-gray-500">
                  <span className="w-2 h-2 rounded-full bg-gray-400 inline-block" />Day off / leave
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <div className="grid grid-cols-2 gap-2">
                {futureDays.map((date) => {
                  const dateStr = format(date, "yyyy-MM-dd");
                  return (
                    <CalendarDropZone
                      key={dateStr}
                      date={date}
                      onDrop={handleDrop}
                      rescheduledTasks={rescheduledMap[dateStr] || []}
                      day={dayLoad[dateStr]}
                      draggingTask={draggingTask}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 border-t border-gray-100 px-5 py-3 bg-white flex items-center justify-between">
          <p className="text-xs text-gray-500">
            {successCount > 0
              ? `✅ Successfully rescheduled ${successCount} task${successCount !== 1 ? "s" : ""}`
              : "Drag tasks to future dates to reduce today's workload"}
          </p>
          <button
            onClick={handleClose}
            className="px-4 py-2 bg-gray-900 hover:bg-gray-700 text-white text-sm font-semibold rounded-xl
              transition-colors shadow-sm"
          >
            Done
          </button>
        </div>

      {/* Loading overlay */}
        {isRescheduling && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] z-10 flex items-center justify-center">
            <div className="bg-white rounded-2xl px-6 py-4 shadow-xl flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-semibold text-gray-700">Rescheduling...</span>
            </div>
          </div>
        )}
      </div>

      {/* Impact Modal */}
      {pendingDrop && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4 overflow-hidden">
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col transform transition-all animate-in zoom-in-95 duration-200"
            data-testid="reschedule-impact"
          >
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-5 relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_70%)]" />
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-md border border-white/30">
                  <FiAlertTriangle className="text-white text-2xl" />
                </div>
                <div>
                  <h3 className="text-white font-extrabold text-xl">Task Sequence Impact</h3>
                  <p className="text-white/90 text-sm font-medium mt-0.5">This task is part of a larger workflow</p>
                </div>
              </div>
            </div>

            <div className="p-6 flex flex-col gap-5 overflow-y-auto max-h-[60vh]">
              {affected.length > 0 && (
                <>
                  <div className="bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-100 flex items-start gap-3">
                    <div className="mt-0.5"><MdWarning className="text-amber-500 text-lg" /></div>
                    <p className="text-sm font-medium leading-relaxed">
                      Moving this subtask to <span className="font-bold bg-amber-200 px-1.5 py-0.5 rounded text-amber-900">{format(pendingDrop.targetDate, "MMM d")}</span> would
                      leave the later stages below due before it. Shifting the sequence moves only those, each to
                      the first day its owner has room for it (never a day off or leave). Stages that still have
                      room keep their dates.
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Later Stages That Would Move</h4>
                    <div className="space-y-3">
                      {affected.map(st => (
                        <div key={st._id} className="bg-white border border-gray-200 rounded-xl p-3 shadow-sm hover:border-amber-300 transition-colors">
                          <p className="font-bold text-gray-800 text-sm mb-2 truncate" title={st.title}>{st.title}</p>

                          <div className="flex items-center gap-4 bg-gray-50 p-2.5 rounded-lg">
                            <div className="flex-1 flex items-center gap-2">
                              <FiClock className="text-gray-400" />
                              <span className="text-sm text-gray-500 font-medium line-through decoration-gray-400">
                                {fmtDay(st.oldDueDate)}
                              </span>
                            </div>

                            <div className="w-8 flex justify-center">
                              <FiArrowRight className="text-amber-500 text-lg" />
                            </div>

                            <div className="flex-1 flex items-center gap-2 bg-amber-100 px-3 py-1.5 rounded-md text-amber-800">
                              <MdCalendarToday className="text-amber-600" />
                              <span className="text-sm font-bold">
                                {fmtDay(st.newDueDate)}
                              </span>
                            </div>
                          </div>

                          {(st.owners || []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {st.owners.map((owner) => (
                                <OwnerLoadChip key={owner.userId} owner={owner} />
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {overloadedOwners.length > 0 && (
                    <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-xs text-red-700 leading-relaxed">
                      Shifting the sequence would put{" "}
                      <span className="font-bold">
                        {[...new Set(overloadedOwners.map((o) => o.name))].join(", ")}
                      </span>{" "}
                      over their daily limit: they have no free day in the next 45 days. Consider moving only this
                      task, or dropping it on a different day.
                    </div>
                  )}
                </>
              )}

              {(shiftExtension || moveOnlyExtension) && (
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 flex items-start gap-3" data-testid="deadline-extension">
                  <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-rose-600 font-bold">!</span>
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-rose-800 mb-1">Main Task Deadline</h4>
                    <p className="text-xs text-rose-700 leading-relaxed mb-2">
                      The main task is due {fmtDay((shiftExtension || moveOnlyExtension).oldDueDate)}. It only moves if you approve it here.
                    </p>
                    <ul className="text-xs text-rose-800 space-y-1 mb-3">
                      {moveOnlyExtension && (
                        <li>
                          Move only this task: deadline becomes{" "}
                          <span className="font-bold">{fmtDay(moveOnlyExtension.newDueDate)}</span>
                        </li>
                      )}
                      {shiftExtension && affected.length > 0 && (
                        <li>
                          Shift the sequence: deadline becomes{" "}
                          <span className="font-bold">{fmtDay(shiftExtension.newDueDate)}</span>
                        </li>
                      )}
                    </ul>
                    <label className="flex items-center gap-2 text-xs font-semibold text-rose-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmExtend}
                        onChange={(e) => setConfirmExtend(e.target.checked)}
                        className="rounded border-rose-300"
                        data-testid="confirm-extend"
                      />
                      I approve extending the main task deadline
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-gray-50 px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-end gap-3">
              <button
                onClick={() => { setPendingDrop(null); setConfirmExtend(false); }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-200 transition-colors"
              >
                Cancel Move
              </button>
              <button
                onClick={() => executeReschedule(pendingDrop.taskId, pendingDrop.targetDate, false, Boolean(moveOnlyExtension))}
                disabled={moveOnlyBlocked}
                title={moveOnlyBlocked ? "Approve the deadline extension first" : undefined}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold border-2 border-gray-200 text-gray-700 bg-white hover:border-gray-300 hover:bg-gray-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Move Only This Task
              </button>
              {affected.length > 0 && (
                <button
                  onClick={() => executeReschedule(pendingDrop.taskId, pendingDrop.targetDate, true, Boolean(shiftExtension))}
                  disabled={shiftBlocked}
                  title={shiftBlocked ? "Approve the deadline extension first" : undefined}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 text-white hover:bg-amber-600 transition-all shadow-md shadow-amber-200 hover:shadow-lg hover:shadow-amber-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Shift Sequence <FiArrowRight />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {planOpen && employee?._id && (
        <RebalancePanel
          userId={employee._id}
          name={employeeName}
          onClose={() => {
            setPlanOpen(false);
            // The plan may have moved today's work: start the drawer afresh
            setRemovedTaskIds(new Set());
            setRescheduledMap({});
            queryClient.invalidateQueries({ queryKey: ["todayTasks", employee._id] });
          }}
        />
      )}
    </>
  );
};

export default OverloadRescheduleDrawer;
