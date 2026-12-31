import React from "react";
import { format } from "date-fns";
import { useWorkedDay } from "../hooks/useVacations";
import { workedDayLabel } from "../../../utils/compOff";

const DAY_TYPES = { weekly_off: "Weekly off", working_day: "Normal working day" };

// What attendance shows for the day a comp-off is claimed for. It only informs:
// field work may have no clock-in, so the approver decides.
export const WorkedDayRecord = ({ date, employeeId, excludeId }) => {
  const { data, isLoading, isError } = useWorkedDay({ date, employeeId, excludeId });
  if (!date) return null;
  if (isLoading) return <p className="text-[10px] text-slate-400 mt-1">Checking attendance...</p>;
  const record = data?.record;
  if (isError || !record) {
    return <p className="text-[10px] text-slate-400 mt-1">Attendance for this day could not be checked.</p>;
  }

  const dayType =
    record.dayType === "holiday" ? `Holiday${record.holidayName ? ` (${record.holidayName})` : ""}` : DAY_TYPES[record.dayType];
  const work = [
    record.clockedIn && (record.hours > 0 ? `clocked ${record.hours} hrs` : "clocked in, hours not closed"),
    record.onDuty && "approved on duty",
  ].filter(Boolean);
  const proven = work.length > 0 && record.dayType !== "working_day";

  return (
    <p
      data-testid="worked-day-record"
      className={`text-[10px] font-semibold leading-snug mt-1 ${proven ? "text-emerald-600" : "text-amber-600"}`}
    >
      {dayType} · {work.length ? work.join(", ") : "no attendance or on duty recorded"}
    </p>
  );
};

// The "worked on" date of a comp-off request
const WorkedDayField = ({ value, onChange, employeeId, excludeId }) => (
  <div className="p-3 rounded-2xl border border-teal-100 bg-teal-50/50">
    <label htmlFor="compOffFor" className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
      Day worked <span className="text-rose-500">*</span>
    </label>
    <input
      id="compOffFor"
      name="compOffFor"
      type="date"
      value={value}
      max={format(new Date(), "yyyy-MM-dd")}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-white border border-teal-100 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 outline-none focus:ring-2 focus:ring-indigo-500"
    />
    <p className="text-[10px] text-slate-500 mt-1 leading-snug">
      {value ? workedDayLabel(value) : "The Sunday, holiday or extra day this day off is for."}
    </p>
    <WorkedDayRecord date={value} employeeId={employeeId} excludeId={excludeId} />
  </div>
);

export default WorkedDayField;
