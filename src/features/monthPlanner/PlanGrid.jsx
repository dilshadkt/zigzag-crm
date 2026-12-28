import { format } from "date-fns";
import { keyToDate } from "../calender/components/rebalance/helpers";
import { formatDuration, formatHoursShort } from "../../utils/workHours";

const CELL = 40;

const toneOf = (day) => {
  if (day.capacity <= 0) return day.after > 0 ? "over" : "off";
  if (day.after > day.capacity) return "over";
  if (day.after > day.comfort) return "busy";
  return "ok";
};

const TONES = {
  over: "bg-red-100 text-red-700 border-red-200",
  busy: "bg-amber-100 text-amber-800 border-amber-200",
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  off: "bg-gray-100 text-gray-400 border-gray-200",
};

const DayCell = ({ day, person }) => {
  const added = day.after - day.before;
  const tone = toneOf(day);
  const already = day.before > day.comfort;
  const title =
    day.capacity <= 0
      ? `${person.name}: not working${day.after ? `, ${formatDuration(day.after)} of work falls here` : ""}`
      : `${person.name}, ${format(keyToDate(day.date), "EEE d MMM")}: ${formatDuration(day.after)} of ${formatDuration(
          day.capacity
        )}${added > 0 ? ` (${formatDuration(added)} from this plan)` : ""}${
          already ? " · already above 80% before this plan" : ""
        } · comfortable up to ${formatDuration(day.comfort)}`;
  return (
    <div
      data-testid="plan-day"
      data-user={person.userId}
      data-date={day.date}
      data-tone={tone}
      data-after={day.after}
      data-added={added}
      data-already={already}
      title={title}
      className={`relative flex h-9 flex-shrink-0 flex-col items-center justify-center rounded-md border leading-none ${TONES[tone]} ${
        added > 0 ? "ring-2 ring-indigo-400 ring-offset-1" : ""
      }`}
      style={{ width: CELL }}
    >
      {already && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {day.capacity <= 0 && !day.after ? (
        <span className="text-[9px] font-semibold">Off</span>
      ) : (
        <span className="text-[10px] font-bold">{day.after ? formatHoursShort(day.after) : "–"}</span>
      )}
    </div>
  );
};

/**
 * Everyone who could get planned work, day by day across the month: their load
 * with the plan in it. Ringed days get new work; amber is above a comfortable
 * day (80%), red past their working hours. A dot marks days that were already
 * above 80% without the plan. The last row adds everyone up.
 */
const PlanGrid = ({ people = [] }) => {
  const sorted = [...people]
    .filter((p) => p.days?.length)
    .sort((a, b) => String(a.position || "").localeCompare(String(b.position || "")) || a.name.localeCompare(b.name));
  const days = sorted[0]?.days || [];
  if (!days.length) {
    return <p className="text-xs text-gray-400">No one to show yet: pick a task flow for a row.</p>;
  }
  const totals = days.map((day, i) =>
    sorted.reduce(
      (sum, person) => ({
        ...sum,
        before: sum.before + (person.days[i]?.before || 0),
        after: sum.after + (person.days[i]?.after || 0),
        capacity: sum.capacity + (person.days[i]?.capacity || 0),
      }),
      { date: day.date, before: 0, after: 0, capacity: 0 }
    )
  );
  return (
    <div className="overflow-x-auto pb-1" data-testid="plan-grid">
      <div className="inline-flex min-w-full flex-col gap-1">
        <div className="flex items-end gap-1">
          <div className="w-32 flex-shrink-0" />
          {days.map((day) => {
            const date = keyToDate(day.date);
            const monday = date.getDay() === 1;
            return (
              <div
                key={day.date}
                className={`flex-shrink-0 text-center text-[9px] leading-tight ${
                  monday ? "font-semibold text-gray-700" : "text-gray-400"
                }`}
                style={{ width: CELL }}
              >
                {format(date, "EEEEE")}
                <br />
                {format(date, "d MMM")}
              </div>
            );
          })}
        </div>
        {sorted.map((person) => {
          const added = person.days.reduce((sum, d) => sum + Math.max(0, d.after - d.before), 0);
          return (
            <div key={person.userId} className="flex items-center gap-1" data-testid="plan-person" data-user={person.userId}>
              <div className="w-32 flex-shrink-0 pr-2" title={person.name}>
                <p className="truncate text-xs font-semibold text-gray-700">{person.name}</p>
                <p className="truncate text-[10px] text-gray-400">
                  {person.position || "—"}
                  {added > 0 ? ` · +${formatHoursShort(added)}` : ""}
                </p>
              </div>
              {person.days.map((day) => (
                <DayCell key={day.date} day={day} person={person} />
              ))}
            </div>
          );
        })}
        <div className="mt-1 flex items-center gap-1 border-t border-gray-200 pt-1" data-testid="plan-team-total">
          <div className="w-32 flex-shrink-0 pr-2">
            <p className="text-xs font-semibold text-gray-700">Everyone</p>
            <p className="text-[10px] text-gray-400">Work / hours available</p>
          </div>
          {totals.map((day) => (
            <div
              key={day.date}
              className={`flex-shrink-0 text-center text-[10px] leading-tight ${
                day.after > day.capacity ? "text-red-700" : "text-gray-700"
              }`}
              style={{ width: CELL }}
              title={`${format(keyToDate(day.date), "EEE d MMM")}: ${formatDuration(day.before)} already, ${formatDuration(
                day.after - day.before
              )} from this plan, ${formatDuration(day.capacity)} available`}
              data-testid="plan-team-day"
              data-date={day.date}
              data-after={day.after}
              data-capacity={day.capacity}
            >
              <span className="block font-bold">{formatHoursShort(day.after)}</span>
              <span className="block text-gray-400">{formatHoursShort(day.capacity)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PlanGrid;
