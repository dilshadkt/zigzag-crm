import { format } from "date-fns";

// Day keys (YYYY-MM-DD) from the server are India-time days; read them at noon
// so the local time zone never shifts the date.
export const keyToDate = (key) => new Date(`${key}T12:00:00`);
export const dayLabel = (key) => (key ? format(keyToDate(key), "EEE d MMM") : "");
export const shortDay = (key) => (key ? format(keyToDate(key), "d MMM") : "");

export const STATUS_STYLES = {
  over: "bg-red-100 text-red-700 border-red-200",
  busy: "bg-amber-100 text-amber-800 border-amber-200",
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  off: "bg-gray-100 text-gray-400 border-gray-200",
};

export const awayLabel = (day) => {
  if (day.capacity > 0) return null;
  if (day.offDay) return "Off";
  return day.leave ? "Leave" : "Off";
};

// apiClient rejects with the response body ({ message, code, ... }); a raw
// axios error or a plain string is handled too.
export const errorBody = (error) =>
  error?.response?.data || (error && typeof error === "object" ? error : { message: error });

export const errorMessage = (error, fallback) => errorBody(error)?.message || fallback;

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// "Fayas K was over the daily limit on Tue 8 Dec" and similar, for one change.
export const changeReason = (change, targetName, titleOf) => {
  if (change.kind === "push") {
    return `Moved with "${titleOf(change.causedBy) || "an earlier stage"}" to keep the stage order`;
  }
  const day = dayLabel(change.overloadedDay);
  return change.reasonCode === "over_limit"
    ? `${targetName} had more work than their hours on ${day}`
    : `${targetName} was above a comfortable load on ${day}`;
};

// The person's working minutes and comfortable load, read from the plan's days.
export const limitsOf = (person) => {
  const working = (person?.days || []).filter((d) => d.capacity > 0 && !d.leave);
  return {
    limit: Math.max(0, ...working.map((d) => d.capacity)),
    comfort: Math.max(0, ...working.map((d) => d.comfort)),
  };
};
