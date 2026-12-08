// How long each subtask of a new task is expected to take, in minutes.
// Mirrors crm-api: taskController createTask (stageEstimate) and
// services/scheduling/dayLoad.js (resolveMinutes), so the form shows the time
// the workload will count.

const idOf = (value) => (value ? String(value._id || value) : "");

/** A subtask's flow weight; missing or invalid counts as 1, like the server. */
export const weightOf = (value) =>
  value !== null && value !== "" && Number(value) >= 0 ? Number(value) : 1;

export const totalWeightOf = (subtasks = []) =>
  subtasks.reduce((sum, step) => sum + weightOf(step?.weightage), 0);

const categoryMinutes = (categories, id) => {
  if (!id) return 0;
  const match = (categories || []).find((category) => String(category._id) === String(id));
  return Number(match?.time) > 0 ? Number(match.time) : 0;
};

/**
 * @returns {{ minutes: number|null, source: "manual"|"flow_share"|"category"|"default" }}
 *   manual: typed in the form; flow_share: the stage's weight share of the main
 *   task category's time; category: the stage's own category time; default: no
 *   estimate (the person's day divided by their task limit is used).
 */
export const stageEstimate = ({ step, taskCategoryId, categories, totalWeight }) => {
  const typed = Number(step?.estimateMinutes);
  if (step?.estimateSource === "manual" && typed > 0) {
    return { minutes: Math.round(typed), source: "manual" };
  }
  const stageCategory = idOf(step?.taskCategory);
  const mainCategory = idOf(taskCategoryId);
  if (!stageCategory || stageCategory === mainCategory) {
    const mainMinutes = categoryMinutes(categories, mainCategory);
    const share =
      totalWeight > 0 ? Math.round((mainMinutes * weightOf(step?.weightage)) / totalWeight) : 0;
    return share > 0 ? { minutes: share, source: "flow_share" } : { minutes: null, source: "default" };
  }
  const own = categoryMinutes(categories, stageCategory);
  return own > 0 ? { minutes: own, source: "category" } : { minutes: null, source: "default" };
};

/** Typed hours ("1.5", "2") to whole minutes; empty or invalid is null. */
export const hoursInputToMinutes = (text) => {
  const hours = Number(String(text ?? "").trim());
  if (!String(text ?? "").trim() || !Number.isFinite(hours) || hours <= 0) return null;
  return Math.min(30 * 24 * 60, Math.round(hours * 60));
};

/** Minutes to what the hours input shows: 90 -> "1.5", 50 -> "0.83" */
export const minutesToHoursInput = (minutes) =>
  minutes > 0 ? String(Math.round((minutes / 60) * 100) / 100) : "";
