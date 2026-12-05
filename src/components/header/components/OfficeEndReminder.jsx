import React, { useEffect, useState } from "react";
import { IoTimeOutline } from "react-icons/io5";
import { useAuth } from "../../../hooks/useAuth";
import { useGetWorkSchedule } from "../../../api/hooks";
import OvertimeRequestModal from "./OvertimeRequestModal";

const SNOOZE_KEY = "officeEndReminderSnoozeUntil";
const DEFAULT_END = "18:00";

const readSnooze = () => {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY)) || 0;
  } catch {
    return 0;
  }
};

const saveSnooze = (until) => {
  try {
    localStorage.setItem(SNOOZE_KEY, String(until));
  } catch {
    // storage unavailable: the in-memory state still snoozes this session
  }
};

const todayAt = (hhmm) => {
  const [h, m] = String(hhmm || DEFAULT_END).split(":").map(Number);
  const d = new Date();
  d.setHours(Number.isFinite(h) ? h : 18, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
};

const formatClock = (date) =>
  date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

/**
 * Asks anyone still clocked in after office hours to clock out, or to ask HR for
 * overtime. Time after office end counts toward hours only with approved
 * overtime, so "continue" without a request is unpaid. Re-appears after a snooze.
 */
const OfficeEndReminder = ({
  isShiftActive,
  shiftStartTime,
  workedLabel,
  onClockOut,
  overtimeRequest,
  todaySubTasks,
}) => {
  const { user, companyId } = useAuth();
  const { data: schedule } = useGetWorkSchedule(companyId || user?.company);
  const [now, setNow] = useState(() => Date.now());
  const [snoozeUntil, setSnoozeUntil] = useState(readSnooze);
  const [showRequest, setShowRequest] = useState(false);

  useEffect(() => {
    if (!isShiftActive) return undefined;
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [isShiftActive]);

  if (!isShiftActive) return null;

  const officeEnd = todayAt(schedule?.workingHours?.end);
  const startedBeforeEnd = !shiftStartTime || shiftStartTime < officeEnd;
  const startedToday =
    shiftStartTime && shiftStartTime.toDateString() === new Date().toDateString();
  const overtimeStatus = startedToday ? overtimeRequest?.status : null;

  const snooze = (minutes) => {
    const until = Date.now() + minutes * 60 * 1000;
    saveSnooze(until);
    setSnoozeUntil(until);
  };

  if (showRequest) {
    return (
      <OvertimeRequestModal
        isOpen
        todaySubTasks={todaySubTasks}
        onClose={() => setShowRequest(false)}
        onSent={() => setShowRequest(false)}
      />
    );
  }

  // Overtime already asked for (or approved): nothing to decide until they clock out
  if (overtimeStatus === "pending" || overtimeStatus === "approved") return null;
  if (now < officeEnd.getTime() || !startedBeforeEnd || now < snoozeUntil) return null;

  const handleClockOut = () => {
    snooze(10);
    onClockOut();
  };

  const rejected = overtimeStatus === "rejected";

  return (
    <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/45 px-4">
      <div
        role="alertdialog"
        aria-labelledby="office-end-title"
        className="w-full max-w-[360px] rounded-3xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <IoTimeOutline className="h-7 w-7" />
          </div>
          <h3 id="office-end-title" className="text-lg font-semibold text-gray-900">
            {startedToday ? "Office time is over" : "You forgot to clock out"}
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            {startedToday
              ? `Office ended at ${formatClock(officeEnd)} and you are still clocked in.`
              : `Your shift from ${formatClock(shiftStartTime)} is still open.`}
          </p>
          {workedLabel && (
            <p className="mt-2 text-xs font-medium text-gray-400">Worked today: {workedLabel}</p>
          )}
          {startedToday && rejected && (
            <p className="mt-3 w-full rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">
              Your overtime request was rejected
              {overtimeRequest?.reviewNotes ? `: ${overtimeRequest.reviewNotes}` : ""}. Time after
              office end will not count.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleClockOut}
          className="mb-2 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Clock out now
        </button>

        {startedToday ? (
          <>
            {!rejected && (
              <button
                type="button"
                onClick={() => setShowRequest(true)}
                className="mb-2 w-full rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-700"
              >
                Request overtime
              </button>
            )}
            <button
              type="button"
              onClick={() => snooze(60)}
              className="w-full rounded-xl bg-gray-100 py-2.5 text-xs font-semibold text-gray-600 transition-colors hover:bg-gray-200"
            >
              Continue without overtime
            </button>
            <p className="mt-2 text-center text-[11px] leading-snug text-gray-400">
              Without approved overtime, time after {formatClock(officeEnd)} is not counted in your
              hours. We will remind you again in an hour.
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => snooze(30)}
            className="w-full rounded-xl bg-gray-100 py-2.5 text-xs font-semibold text-gray-600 transition-colors hover:bg-gray-200"
          >
            Remind me in 30 min
          </button>
        )}
      </div>
    </div>
  );
};

export default OfficeEndReminder;
