// Workload is measured in minutes (crm-api services/scheduling/dayLoad.js).
// These turn minutes into what people read.

const whole = (minutes) => Math.max(0, Math.round(Number(minutes) || 0));

/** 330 -> "5h 30m", 45 -> "45m", 480 -> "8h" */
export const formatDuration = (minutes) => {
  const total = whole(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (!hours) return `${mins}m`;
  return mins ? `${hours}h ${mins}m` : `${hours}h`;
};

/** Short, for badges: 330 -> "5.5h", 45 -> "45m", 480 -> "8h" */
export const formatHoursShort = (minutes) => {
  const total = whole(minutes);
  if (total < 60) return `${total}m`;
  const hours = Math.round((total / 60) * 10) / 10;
  return `${hours}h`;
};

/** "5.5h of 8h" */
export const loadOfDay = (load, capacity) =>
  `${formatHoursShort(load)} of ${formatHoursShort(capacity)}`;

/** Where a task's time comes from, for a tooltip */
export const minutesSourceLabel = (source) =>
  ({
    task: "set on the task",
    manual: "set on the task",
    category: "its category's time",
    flow_share: "its share of the main task's category time",
    default: "no estimate: the position's day divided by its task limit",
  })[source] || "";
