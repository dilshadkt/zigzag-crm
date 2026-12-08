import { format } from "date-fns";
import { STATUS_STYLES, awayLabel, keyToDate } from "./helpers";
import { formatDuration, formatHoursShort } from "../../../../utils/workHours";

const CELL = 48;

// One person's day: the working time after the plan (minutes, shown in hours),
// the earlier time struck through when it changes.
const DayCell = ({ day, was, userId, name }) => {
  const away = awayLabel(day);
  const changed = was !== undefined && was !== day.load;
  const status = day.status;
  const title = away
    ? `${name}: ${away === "Off" ? "day off" : "on leave"}${day.load ? `, ${formatDuration(day.load)} of work still falls here` : ""}`
    : `${name}: ${formatDuration(day.load)} of ${formatDuration(day.capacity)}${
        changed ? ` (was ${formatDuration(was)})` : ""
      } · comfortable up to ${formatDuration(day.comfort)}`;

  return (
    <div
      data-testid="rebalance-day"
      data-user={userId}
      data-date={day.date}
      data-status={status}
      data-load={day.load}
      title={title}
      className={`h-11 rounded-lg border flex flex-col items-center justify-center leading-none ${
        STATUS_STYLES[status] || STATUS_STYLES.ok
      } ${changed ? "ring-2 ring-indigo-400 ring-offset-1" : ""}`}
      style={{ width: CELL }}
    >
      {away && !day.load ? (
        <span className="text-[10px] font-semibold">{away}</span>
      ) : (
        <span className="text-[11px] font-bold">{formatHoursShort(day.load)}</span>
      )}
      {changed && <span className="text-[9px] mt-0.5 line-through opacity-70">{formatHoursShort(was)}</span>}
    </div>
  );
};

/**
 * Day-by-day load for everyone the plan touches: the employee first, then the
 * people whose later stages move. Ringed days change.
 */
const LoadTimeline = ({ before = [], after = [], targetUserId }) => {
  const people = [...after].sort((a, b) =>
    a.userId === targetUserId ? -1 : b.userId === targetUserId ? 1 : (a.name || "").localeCompare(b.name || "")
  );
  const days = people[0]?.days || [];
  if (!days.length) return null;

  return (
    <div className="overflow-x-auto pb-1" data-testid="rebalance-timeline">
      <div className="inline-flex flex-col gap-1.5 min-w-full">
        <div className="flex items-end gap-1">
          <div className="w-28 flex-shrink-0" />
          {days.map((day) => {
            const date = keyToDate(day.date);
            const monday = date.getDay() === 1;
            return (
              <div
                key={day.date}
                className={`text-center text-[9px] leading-tight ${monday ? "text-gray-700 font-semibold" : "text-gray-400"}`}
                style={{ width: CELL }}
              >
                {format(date, "EEE")}
                <br />
                {format(date, "d MMM")}
              </div>
            );
          })}
        </div>
        {people.map((person) => {
          const was = before.find((p) => p.userId === person.userId);
          return (
            <div key={person.userId} className="flex items-center gap-1">
              <div
                className="w-28 flex-shrink-0 pr-2 text-xs font-semibold text-gray-700 truncate"
                title={person.name || ""}
              >
                {person.name || "Someone"}
                <span className="block text-[10px] font-normal text-gray-400">
                  {person.userId !== targetUserId ? "next stages · " : ""}
                  {formatHoursShort(Math.max(0, ...person.days.filter((d) => !d.leave).map((d) => d.capacity)))} a day
                </span>
              </div>
              {person.days.map((day, index) => (
                <DayCell
                  key={day.date}
                  day={day}
                  was={was?.days[index]?.load}
                  userId={person.userId}
                  name={person.name || "Someone"}
                />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LoadTimeline;
