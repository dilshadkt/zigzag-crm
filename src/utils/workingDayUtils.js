/**
 * workingDayUtils.js
 *
 * Pure calendar utilities for working-day calculation.
 * No framework dependencies — safe to use in any context.
 *
 * WeeklyOff rule shape:
 *   { day: 0-6, occurrence: "all"|"first"|"second"|"third"|"fourth"|"last" }
 *   day values: 0=Sunday, 1=Monday … 6=Saturday
 */

const OCCURRENCE_MAP = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
};

/**
 * How many days are in a given month?
 * @param {number} year
 * @param {number} month  0-indexed (0 = January)
 */
const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();

/**
 * Which occurrence (1st, 2nd, 3rd…) is this weekday within its month?
 * e.g. the 2nd Sunday → 2
 * @param {Date} date
 * @returns {number}
 */
export const getNthOccurrenceInMonth = (date) => {
  return Math.ceil(date.getDate() / 7);
};

/**
 * Is this the LAST occurrence of this weekday in its month?
 * e.g. "last Sunday" of April
 * @param {Date} date
 * @returns {boolean}
 */
export const isLastOccurrenceInMonth = (date) => {
  const dim = daysInMonth(date.getFullYear(), date.getMonth());
  return date.getDate() + 7 > dim;
};

/**
 * Check whether a given date matches any of the weekly-off rules.
 * @param {Date} date
 * @param {Array<{day: number, occurrence: string}>} weeklyOffs
 * @returns {boolean}
 */
export const isWeeklyOff = (date, weeklyOffs = []) => {
  if (!weeklyOffs || weeklyOffs.length === 0) return false;

  const dayOfWeek = date.getDay(); // 0-6

  for (const rule of weeklyOffs) {
    if (rule.day !== dayOfWeek) continue;

    if (rule.occurrence === "all") return true;

    if (rule.occurrence === "last") {
      if (isLastOccurrenceInMonth(date)) return true;
      continue;
    }

    const expectedNth = OCCURRENCE_MAP[rule.occurrence];
    if (expectedNth !== undefined && getNthOccurrenceInMonth(date) === expectedNth) {
      return true;
    }
  }

  return false;
};

/**
 * Check whether a given date is a company holiday.
 * @param {Date} date
 * @param {Array<{date: string|Date, active: boolean}>} holidays
 * @returns {boolean}
 */
export const isHoliday = (date, holidays = []) => {
  if (!holidays || holidays.length === 0) return false;

  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const dTime = d.getTime();

  return holidays.some((h) => {
    if (h.active === false) return false;
    const hDate = new Date(h.date);
    hDate.setHours(0, 0, 0, 0);
    return hDate.getTime() === dTime;
  });
};

/**
 * Combined check for weekly-off and holidays.
 */
export const isOffDay = (date, weeklyOffs = [], holidays = []) => {
  return isWeeklyOff(date, weeklyOffs) || isHoliday(date, holidays);
};

/**
 * Why a date is not a working day: { type: "Holiday" | "Weekly Off", name } or
 * null when the company works that day. Holidays win over weekly offs.
 */
export const getOffDayReason = (date, weeklyOffs = [], holidays = []) => {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  if (isHoliday(d, holidays)) {
    const dayStart = new Date(d).setHours(0, 0, 0, 0);
    const holiday = holidays.find((h) => {
      if (h.active === false) return false;
      return new Date(h.date).setHours(0, 0, 0, 0) === dayStart;
    });
    return { type: "Holiday", name: holiday?.name || "Holiday" };
  }
  if (isWeeklyOff(d, weeklyOffs)) {
    return { type: "Weekly Off", name: d.toLocaleDateString("en-US", { weekday: "long" }) };
  }
  return null;
};

// "YYYY-MM-DD" form values are read as local calendar days, not UTC midnight.
export const parseDayValue = (value) => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, day] = value.split("-").map(Number);
    return new Date(y, m - 1, day);
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * Which subtasks start or fall due on a weekly off / holiday. Nothing is moved:
 * this only feeds the warning shown while creating the task.
 * @param {Array<{taskName?: string, startDate?: string|Date, dueDate?: string|Date}>} subtasks
 * @returns {Array<{index: number, taskName: string, field: "startDate"|"dueDate", date: Date, reason: {type: string, name: string}}>}
 */
export const findSubtasksOnOffDays = (subtasks = [], weeklyOffs = [], holidays = []) => {
  const found = [];
  (subtasks || []).forEach((step, index) => {
    ["startDate", "dueDate"].forEach((field) => {
      const date = parseDayValue(step?.[field]);
      const reason = getOffDayReason(date, weeklyOffs, holidays);
      if (reason) {
        found.push({ index, taskName: step?.taskName || `Step ${index + 1}`, field, date, reason });
      }
    });
  });
  return found;
};

/**
 * Return the next working day on or after `date`.
 * Shifts forward (skipping off days) until a working day is found.
 * Safety cap: max 14 days forward to avoid infinite loops.
 * @param {Date} date
 * @param {Array} weeklyOffs
 * @param {Array} holidays
 * @returns {Date}  A new Date object (original is not mutated)
 */
export const nextWorkingDay = (date, weeklyOffs = [], holidays = []) => {
  let d = new Date(date);
  let safety = 0;
  while (isOffDay(d, weeklyOffs, holidays) && safety < 14) {
    d = new Date(d);
    d.setDate(d.getDate() + 1);
    safety++;
  }
  return d;
};

/**
 * Return the last working day on or before `date` (at most 14 days back).
 * @returns {Date}  A new Date object (original is not mutated)
 */
export const previousWorkingDay = (date, weeklyOffs = [], holidays = []) => {
  let d = new Date(date);
  let safety = 0;
  while (isOffDay(d, weeklyOffs, holidays) && safety < 14) {
    d = new Date(d);
    d.setDate(d.getDate() - 1);
    safety++;
  }
  return isOffDay(d, weeklyOffs, holidays) ? new Date(date) : d;
};

/**
 * A Date as its local "YYYY-MM-DD" day. Unlike toISOString(), this does not
 * move the day back for users east of UTC.
 */
export const toDayValue = (date) => {
  if (!date || isNaN(new Date(date).getTime())) return "";
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Format a Date to "Mon Apr 21" style (for UI display).
 * @param {Date} date
 * @returns {string}
 */
export const formatShortDate = (date) => {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

/**
 * Determine the color for a due date based on its proximity to the current date.
 * - Green: More than 3 days in the future
 * - Orange: Within 3 days of due date
 * - Red: Overdue
 * @param {string|Date} dueDate
 * @param {string} status - Optional task status
 * @returns {string} Tailwind color class
 */
export const getDueDateColor = (dueDate, status) => {
  if (!dueDate) return "";

  // If task is completed or approved, show default color
  if (status === "completed" || status === "approved" || status === "client-approved") {
    return "";
  }

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);

  const diffTime = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "text-red-600 font-semibold"; // Overdue
  if (diffDays <= 3) return "text-orange-600 font-semibold"; // Deadline close
  return "text-green-600 font-semibold"; // Far
};

/**
 * Core pipeline: take a task's start/due dates + flow steps + weeklyOffs + holidays,
 * and return adjusted per-step date ranges.
 *
 * Algorithm:
 *  1. Adjust the task's own startDate to the next working day if needed.
 *  2. Compute proportional raw durations (same logic as the backend).
 *  3. For each step:
 *     a. step.startDate = currentDate (already a working day from previous iteration)
 *     b. step.rawDueDate = currentDate + stepDuration
 *     c. step.dueDate = nextWorkingDay(rawDueDate)
 *     d. currentDate = step.dueDate  (cascade shift)
 *     e. Mark wasAdjusted if rawDueDate !== dueDate
 *
 * @param {string|Date} taskStart   Task start date
 * @param {string|Date} taskDue     Task due date
 * @param {Array<{taskName, assignee, weightage}>} flows  Flow steps
 * @param {Array} weeklyOffs        Company weekly-off rules
 * @param {Array} holidays          Company holidays
 * @returns {Array<{
 *   index: number,
 *   taskName: string,
 *   assignee: object|string,
 *   startDate: Date,
 *   dueDate: Date,
 *   wasAdjusted: boolean,
 *   adjustedDay: string|null,
 * }>}
 */
const getWorkingDaysCount = (start, end, weeklyOffs, holidays) => {
  let count = 0;
  let curr = new Date(start);
  curr.setHours(0, 0, 0, 0);
  const endT = new Date(end);
  endT.setHours(0, 0, 0, 0);
  let safety = 0;
  while (curr < endT && safety < 1000) {
    if (!isOffDay(curr, weeklyOffs, holidays)) count++;
    curr.setDate(curr.getDate() + 1);
    safety++;
  }
  return count;
};

const addWorkingDays = (start, days, weeklyOffs, holidays) => {
  let curr = new Date(start);
  curr.setHours(0, 0, 0, 0);
  let daysToAdd = days;
  let safety = 0;
  while (daysToAdd > 0 && safety < 1000) {
    curr.setDate(curr.getDate() + 1);
    if (!isOffDay(curr, weeklyOffs, holidays)) {
      daysToAdd--;
    }
    safety++;
  }
  return curr;
};

export const computeFlowDatesWithSchedule = (
  taskStart,
  taskDue,
  flows,
  weeklyOffs = [],
  holidays = []
) => {
  if (!taskStart || !taskDue || !flows || flows.length === 0) return [];

  // Work in local calendar days: "2026-12-26" is the 26th wherever the user is.
  const rawTaskStart = parseDayValue(taskStart);
  const rawTaskDue = parseDayValue(taskDue);
  if (!rawTaskStart || !rawTaskDue) return [];
  rawTaskStart.setHours(0, 0, 0, 0);
  rawTaskDue.setHours(0, 0, 0, 0);

  // Steps run from the first working day on or after the start to the last
  // working day on or before the due date. Only when there is no working day
  // in between do they keep the dates as given.
  let firstDay = nextWorkingDay(rawTaskStart, weeklyOffs, holidays);
  let lastDay = previousWorkingDay(rawTaskDue, weeklyOffs, holidays);
  if (firstDay > rawTaskDue) firstDay = new Date(rawTaskStart);
  if (lastDay < firstDay) lastDay = new Date(rawTaskDue);

  const weights = flows.map((s) => (s.weightage !== undefined ? s.weightage : 1));
  const totalWeightage = weights.reduce((sum, w) => sum + w, 0);

  const totalWorkingDays = Math.max(
    1,
    getWorkingDaysCount(firstDay, lastDay, weeklyOffs, holidays)
  );

  // Proportional step durations (using working days)
  const stepDurations = new Array(flows.length).fill(0);
  if (totalWeightage > 0) {
    let currentWeightSum = 0;
    let prevActualEnd = 0;
    for (let i = 0; i < flows.length; i++) {
      if (weights[i] > 0) {
        currentWeightSum += weights[i];
        const idealEnd = (currentWeightSum / totalWeightage) * totalWorkingDays;
        const actualEnd = Math.round(idealEnd);
        stepDurations[i] = Math.max(0, actualEnd - prevActualEnd);
        prevActualEnd = actualEnd;
      }
    }
  }

  // When the task is due on an off day, the last step ends on the working day
  // before it; say so on that step.
  const dueOffReason = getOffDayReason(rawTaskDue, weeklyOffs, holidays);
  const dueWasMoved = lastDay.getTime() !== rawTaskDue.getTime();

  const result = [];
  let currentDate = new Date(firstDay);

  for (let i = 0; i < flows.length; i++) {
    const step = flows[i];
    const stepStartDate = new Date(currentDate);

    // Adding working days only ever lands on a working day.
    const rawDue = addWorkingDays(currentDate, stepDurations[i], weeklyOffs, holidays);

    // Never past the last working day, and the last step always ends on it.
    const isLast = i === flows.length - 1;
    const finalDue = isLast || rawDue > lastDay ? new Date(lastDay) : rawDue;

    const wasAdjusted = isLast && dueWasMoved && Boolean(dueOffReason);

    result.push({
      index: i,
      taskName: step.taskName,
      assignee: step.assignee,
      weightage: step.weightage,
      startDate: new Date(stepStartDate),
      dueDate: new Date(finalDue),
      wasAdjusted,
      skippedDay: wasAdjusted ? dueOffReason.name : null,
      skippedDayType: wasAdjusted ? dueOffReason.type : null,
    });

    // Cascade: next step starts where this one ends
    currentDate = new Date(finalDue);
  }

  return result;
};
