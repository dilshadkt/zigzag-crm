// Whether a person has room for a piece of work, and what else could be done.
// Minutes, as in crm-api services/scheduling/dayLoad.js: a long task is spread
// over the working days just before it is due, at the person's comfortable pace.
import { formatHoursShort } from "../../utils/workHours";

const MAX_SPREAD_DAYS = 10;
const MAX_SUGGESTIONS = 3;

/** A date input value, ISO string or Date as YYYY-MM-DD */
export const dayKey = (value) => {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  const pad = (n) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
};

export const addDays = (key, days) => {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

export const dayLabel = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "10:30" -> "10:30 am" */
export const clockLabel = (hhmm) => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};

const isShoot = (category) =>
  Boolean(category?.noCarryOver) &&
  (Boolean(category.coversWork) || category.mapsToQuota === "shooting" || /\bshoot/i.test(category.name || ""));

/**
 * The time a piece of work takes from a day. Fixed-date work (e.g. publishing)
 * takes none; a shoot takes all of its time on its own day. minutes null: the
 * person's average task.
 */
export const effortFor = (category, minutes) => {
  const own = Number(minutes) > 0 ? Number(minutes) : Number(category?.time) > 0 ? Number(category.time) : null;
  if (!category?.noCarryOver) return { minutes: own, singleDay: false };
  return isShoot(category) ? { minutes: own, singleDay: true } : { minutes: 0, singleDay: true };
};

export const dayOf = (person, key) => person?.days.find((day) => day.date === key) || null;

/**
 * @param {Object} person - From useCapacity
 * @param {Object} work - { startKey, dueKey, minutes, singleDay, taken }
 *   taken: (userId, day) => minutes this form already gives the person that day
 * @returns {{ code: "ok"|"off"|"leave"|"full", day, minutes, free }|null} null when the day was not read
 */
export const roomFor = (person, { startKey, dueKey, minutes, singleDay = false, taken = () => 0 }) => {
  const day = dayOf(person, dueKey);
  if (!day) return null;
  const freeOn = (entry) => Math.max(0, entry.free - taken(String(person.userId), entry.date));
  const needs = minutes ?? person.fallbackMinutes ?? 0;
  const base = { day, minutes: needs, free: freeOn(day) };
  if (day.leave === "full") return { ...base, code: "leave" };
  if (day.offDay) return { ...base, code: "off" };

  const wanted = singleDay || !(person.pace > 0) ? 1 : Math.min(MAX_SPREAD_DAYS, Math.max(1, Math.ceil(needs / person.pace)));
  const working = person.days
    .filter((entry) => entry.date <= dueKey && (!startKey || entry.date >= startKey || entry.date === dueKey) && entry.capacity > 0)
    .slice(-wanted);
  const share = needs / working.length;
  return { ...base, code: working.every((entry) => share <= freeOn(entry)) ? "ok" : "full" };
};

/** Short text for a picker: "3h free", "full", "on leave" */
export const roomLabel = (room) => {
  if (!room) return "";
  if (room.code === "leave") return "on leave";
  if (room.code === "off") return "day off";
  const half = room.day.leave ? ", ½ day leave" : "";
  return room.free > 0 ? `${formatHoursShort(room.free)} free${half}` : `full${half}`;
};

/** Other people with room for the work on its day: same position first, then the most free time. */
export const peopleWithRoom = ({ capacity, candidates, chosen = [], position, work }) => {
  const taken = new Set(chosen.map(String));
  return candidates
    .filter(({ value }) => !taken.has(String(value)))
    .map(({ value, label }) => {
      const person = capacity?.get(String(value));
      return person ? { value, label: person.name || label, position: person.position, room: roomFor(person, work) } : null;
    })
    .filter((option) => option?.room?.code === "ok")
    .sort(
      (a, b) =>
        Number(b.position === position) - Number(a.position === position) ||
        b.room.free - a.room.free ||
        a.label.localeCompare(b.label)
    )
    .slice(0, MAX_SUGGESTIONS);
};

/** The nearest other days the person has room for the work, within its limits. */
export const daysWithRoom = ({ person, work, minKey = null, maxKey = null }) =>
  person.days
    .filter(({ date }) => date !== work.dueKey && (!minKey || date >= minKey) && (!maxKey || date <= maxKey))
    .filter(({ date }) => roomFor(person, { ...work, dueKey: date })?.code === "ok")
    .map(({ date }) => ({ date, offset: daysBetween(work.dueKey, date) }))
    .sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset) || b.offset - a.offset)
    .slice(0, MAX_SUGGESTIONS);
