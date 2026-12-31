import { useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import DayLoadBadge from "../calender/components/DayLoadBadge";
import { useCapacity } from "./api";
import { addDays, dayKey, dayLabel } from "./rules";

const DAYS = 10;
// A shoot or meeting that falls in leave, or two meetings at once
const clashRing = (day) => (day.reservations.some((item) => item.clash) ? "ring-2 ring-red-300" : "");

/**
 * Hours booked per person for the next days, above the Board's columns. One
 * person (the assignee filter, or yourself) is always shown; the whole team
 * opens on request.
 */
const BoardCapacity = ({ people = [], single = false }) => {
  const [open, setOpen] = useState(false);
  const show = single || open;
  const from = dayKey(new Date());
  const { data, isLoading, isError } = useCapacity({
    userIds: people.map((person) => person._id),
    from,
    to: addDays(from, DAYS - 1),
    enabled: show,
  });
  if (!people.length || (single && isError)) return null;
  const rows = people.map((person) => data?.get(String(person._id))).filter(Boolean);

  return (
    <div className="mb-2 rounded-2xl border border-gray-100 bg-white px-3 py-2" data-testid="board-capacity">
      {!single && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 hover:text-blue-700"
        >
          <FiChevronDown className={`transition-transform ${open ? "" : "-rotate-90"}`} />
          Team capacity, next {DAYS} days
        </button>
      )}
      {show && isLoading && <p className="py-1 text-xs text-gray-500">Loading capacity…</p>}
      {show && isError && <p className="py-1 text-xs text-gray-500">Capacity could not be loaded.</p>}
      {show && rows.length > 0 && (
        <div className={`max-h-56 overflow-auto ${single ? "" : "mt-2"}`}>
          <table className="w-full border-separate border-spacing-x-1 border-spacing-y-0.5 text-left">
            <thead>
              <tr>
                <th className="sticky top-0 bg-white pr-2 text-[11px] font-semibold text-gray-500">Booked of working hours</th>
                {rows[0].days.map((day) => (
                  <th key={day.date} className="sticky top-0 whitespace-nowrap bg-white text-[11px] font-medium text-gray-500">
                    {dayLabel(day.date)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((person) => (
                <tr key={person.userId}>
                  <td className="whitespace-nowrap pr-2 text-xs font-semibold text-gray-700">{person.name}</td>
                  {person.days.map((day) => (
                    <td key={day.date}>
                      <span className={`inline-flex rounded-full ${clashRing(day)}`}>
                        <DayLoadBadge day={day} name={person.name} />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default BoardCapacity;
