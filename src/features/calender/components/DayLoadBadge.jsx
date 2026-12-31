import { formatDuration, formatHoursShort } from "../../../utils/workHours";
import { clockLabel } from "../../capacity/rules";

const STATUS_STYLES = {
  over: "bg-red-100 text-red-700 border-red-200",
  busy: "bg-amber-100 text-amber-800 border-amber-200",
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  off: "bg-gray-100 text-gray-500 border-gray-200",
};

const leaveLabel = (leave) =>
  leave === "full" ? "Leave" : leave ? "½ leave" : null;

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// One person's working time on one day, e.g. "9h/8h" in red when over their
// hours. Load, capacity and comfort are minutes. The load always covers every
// project, so with a project filter on (projectFiltered) the tooltip says so.
// Shoots and meetings are part of the load; the tooltip lists them.
const reservationText = (item) =>
  `${item.kind === "shoot" ? `shoot ${formatDuration(item.minutes)}` : `meeting ${clockLabel(item.from)} to ${clockLabel(item.to)}`}${
    item.clash === "leave" ? " (during leave)" : item.clash === "meeting" ? " (overlaps another meeting)" : ""
  }`;

const DayLoadBadge = ({ day, name, projectFiltered = false }) => {
  if (!day) return null;
  const { load, capacity, comfort, offDay, leave, status, count = 0, dueCount = count, reservations = [] } = day;
  const away = offDay ? "Off" : leaveLabel(leave);

  let text;
  if (capacity <= 0) text = load > 0 ? `${away} · ${formatHoursShort(load)}` : away;
  else text = `${formatHoursShort(load)}/${formatHoursShort(capacity)}${leave ? " · ½" : ""}`;

  const startsEarly = count - dueCount;
  // Long tasks take time on the days before they are due
  const tasks = `${plural(count, "task")}${startsEarly > 0 ? `, ${startsEarly} of them due later but taking time on this day` : ""}`;
  const scope = projectFiltered ? " · all projects, not only the filtered ones" : "";

  const held = reservations.length ? ` · ${reservations.map(reservationText).join(", ")}` : "";
  const free = capacity > 0 ? ` · ${formatDuration(Math.max(0, capacity - load))} free` : "";

  const title =
    capacity <= 0
      ? `${name}: ${offDay ? "day off" : "on leave"}${load ? `, ${formatDuration(load)} of open work still falls here` : ""}${held}${scope}`
      : `${name}: ${formatDuration(load)} booked (${tasks})${held}${free} · ${formatDuration(capacity)} working day${
          leave ? " (half-day leave)" : ""
        } · comfortable up to ${formatDuration(comfort)}${scope}`;

  return (
    <span
      title={title}
      data-load-status={status}
      className={`inline-flex items-center rounded-full border px-1.5 py-[1px] text-[9px] md:text-[10px] font-bold leading-none ${
        STATUS_STYLES[status] || STATUS_STYLES.ok
      }`}
    >
      {text}
    </span>
  );
};

export default DayLoadBadge;
