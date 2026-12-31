import { FiAlertTriangle, FiCalendar, FiUser } from "react-icons/fi";
import { formatDuration, formatHoursShort } from "../../utils/workHours";
import Reservations from "./Reservations";
import { dayLabel, daysWithRoom, peopleWithRoom, roomFor } from "./rules";

const headline = (person, room, dueKey) => {
  const first = person.name.split(" ")[0];
  const on = dayLabel(dueKey);
  if (room.code === "leave") return `${first} is on leave on ${on}.`;
  if (room.code === "off") return `${on} is a day off.`;
  const half = room.day.leave ? ` ${first} is on half-day leave (${room.day.leave === "first_half" ? "morning" : "afternoon"}).` : "";
  if (room.code === "full") {
    return `${first} does not have room: this takes ${formatDuration(room.minutes)}, and ${formatDuration(room.free)} of ${formatDuration(room.day.capacity)} is free on ${on}.${half}`;
  }
  return `${first} has ${formatDuration(room.free)} of ${formatDuration(room.day.capacity)} free on ${on}.${half}`;
};

/**
 * The chosen people's day where the work would land. When someone is away or
 * would be over their hours, offers people with room and days with room; the
 * choice stays with the user and nothing is blocked.
 *
 * work: { startKey, dueKey, minutes, singleDay, taken } (rules.js roomFor)
 * candidates: the picker's options { value, label }
 */
const CapacityAdvice = ({ capacity, chosen = [], candidates = [], work, minKey, maxKey, onReassign, onMoveDate }) => {
  if (!capacity || !work?.dueKey) return null;
  const people = chosen
    .map((id) => capacity.get(String(id)))
    .filter(Boolean)
    .map((person) => ({ person, room: roomFor(person, work) }))
    .filter(({ room }) => room);
  if (!people.length) return null;

  return (
    <div className="space-y-2" data-testid="capacity-advice">
      {people.map(({ person, room }) => {
        const clash = room.day.reservations.some((item) => item.clash);
        const problem = room.code !== "ok";
        const others = problem && onReassign
          ? peopleWithRoom({ capacity, candidates, chosen, position: person.position, work })
          : [];
        const days = problem && onMoveDate ? daysWithRoom({ person, work, minKey, maxKey }) : [];
        return (
          <div
            key={person.userId}
            data-room={room.code}
            className={`rounded-xl border px-3 py-2 ${
              problem || clash ? "border-amber-200 bg-amber-50" : "border-gray-100 bg-gray-50"
            }`}
          >
            <p className={`flex items-start gap-1.5 text-xs ${problem || clash ? "text-amber-800" : "text-gray-600"}`}>
              {(problem || clash) && <FiAlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />}
              <span>{headline(person, room, work.dueKey)}</span>
            </p>
            {room.day.reservations.length > 0 && (
              <div className="mt-1.5">
                <Reservations list={room.day.reservations} />
              </div>
            )}
            {(others.length > 0 || days.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {others.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    data-testid="capacity-reassign"
                    onClick={() => onReassign(person.userId, option.value)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 hover:border-blue-300 hover:text-blue-700"
                  >
                    <FiUser className="h-3 w-3" /> Give to {option.label} ({formatHoursShort(option.room.free)} free)
                  </button>
                ))}
                {days.map(({ date }) => (
                  <button
                    key={date}
                    type="button"
                    data-testid="capacity-move"
                    onClick={() => onMoveDate(date)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 hover:border-blue-300 hover:text-blue-700"
                  >
                    <FiCalendar className="h-3 w-3" /> Move to {dayLabel(date)}
                  </button>
                ))}
              </div>
            )}
            {problem && !others.length && !days.length && (
              <p className="mt-1 text-[11px] text-amber-800">Nobody else here has room, and no other day fits these dates.</p>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default CapacityAdvice;
