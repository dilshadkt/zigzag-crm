// Client-side twin of compOffProblem in crm-api/services/attendance/compOff.js,
// which has the final say (it also refuses a comp-off on a day already off).

const dayKey = (value) => {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

// "Sun, 7 Jun 2026"
export const workedDayLabel = (value) => {
  const key = dayKey(value);
  if (!key) return "";
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

// What is wrong with a comp-off request, or "". `others` are the person's other requests.
export const compOffProblem = (request, others = []) => {
  if (request.type !== "comp_off") return "";
  const worked = dayKey(request.compOffFor);
  if (!worked) return "Choose the day you worked that this comp-off is for.";
  if (dayKey(request.startDate) !== dayKey(request.endDate)) {
    return "A comp-off is one day for one worked day. Send a separate request for each day.";
  }
  if (worked >= dayKey(request.startDate)) return "The comp-off must be taken after the day that was worked.";

  const claimed = (others || [])
    .filter(
      (r) =>
        r.type === "comp_off" &&
        ["pending", "approved"].includes(r.status) &&
        dayKey(r.compOffFor) === worked
    )
    .reduce((sum, r) => sum + (r.isHalfDay ? 0.5 : 1), 0);
  if (claimed + (request.isHalfDay ? 0.5 : 1) > 1) {
    return claimed >= 1
      ? `A comp-off for ${workedDayLabel(worked)} was already requested.`
      : `Half of the comp-off for ${workedDayLabel(worked)} was already requested. Only a half day is left.`;
  }
  return "";
};
