import React, { useState } from "react";
import { format } from "date-fns";
import { companyDayDate } from "../../../utils/companyDate";
import { toast } from "react-hot-toast";
import { FiClock, FiX } from "react-icons/fi";
import {
  useReviewAttendanceCorrection,
  useReviewOvertimeRequest,
  apiErrorMessage,
} from "../hooks/useAttendanceMutations";
import { formatAttendanceTime } from "../utils";

const employeeName = (employee) =>
  `${employee?.firstName || ""} ${employee?.lastName || ""}`.trim() || "Employee";

const formatMinutes = (min) => {
  const total = Math.max(0, Math.round(min || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
};

const Avatar = ({ employee }) => {
  const name = employeeName(employee);
  return (
    <div className="w-10 h-10 rounded-full overflow-hidden bg-[#3F8CFF] text-white flex items-center justify-center shrink-0">
      {employee?.profileImage ? (
        <img src={employee.profileImage} alt={name} className="w-full h-full object-cover" />
      ) : (
        <span className="text-sm font-medium">{name.charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
};

/** One overtime request: what the employee plans to do, and how long they have worked so far. */
const OvertimeCard = ({ request }) => {
  const reviewMutation = useReviewOvertimeRequest();
  const [limitHours, setLimitHours] = useState("");
  const [notes, setNotes] = useState("");
  const name = employeeName(request.employee);
  const dateLabel = request.date ? format(companyDayDate(request.date), "EEE, MMM d") : "";
  const limit = Number(limitHours);
  const limitInvalid = limitHours !== "" && !(limit > 0);

  const handleReview = async (status) => {
    if (status === "approved" && limitInvalid) return;
    try {
      await reviewMutation.mutateAsync({
        requestId: request._id,
        data: {
          status,
          reviewNotes: notes.trim(),
          approvedMinutes: status === "approved" && limitHours !== "" ? Math.round(limit * 60) : null,
        },
      });
      toast.success(status === "approved" ? "Overtime approved" : "Overtime rejected");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to update request"));
    }
  };

  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <Avatar employee={request.employee} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 truncate">{name}</p>
          <p className="text-xs text-gray-500">
            {dateLabel}
            {request.createdAt ? ` · asked at ${formatAttendanceTime(request.createdAt)}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
          Overtime
        </span>
      </div>

      <div className="rounded-xl bg-[#F7F9FC] p-2.5 text-xs mb-3">
        <p className="text-gray-400 mb-0.5">After office end so far</p>
        <p className="font-semibold text-gray-800">
          {formatMinutes(request.afterHoursMinutes)}
          {request.stillWorking ? " · still working" : " · clocked out"}
        </p>
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1">
        Plans to work on
      </p>
      <ul className="mb-3 space-y-1">
        {(request.plannedTasks || []).map((task, i) => (
          <li key={task.subTask || i} className="text-xs text-gray-700">
            • {task.title || "Untitled task"}
            {task.projectName ? <span className="text-gray-400"> · {task.projectName}</span> : null}
          </li>
        ))}
        {request.otherWork && (
          <li className="text-xs text-gray-700">
            • {request.otherWork}
            <span className="text-gray-400"> · not in task list</span>
          </li>
        )}
      </ul>

      {request.note && (
        <p className="text-xs text-gray-600 mb-3 rounded-xl bg-amber-50/60 p-2.5">{request.note}</p>
      )}

      <div className="grid grid-cols-[110px_1fr] gap-2 mb-3">
        <label className="block">
          <span className="block text-[11px] text-gray-400 mb-1">Approve up to (h)</span>
          <input
            type="number"
            min="0.25"
            step="0.25"
            value={limitHours}
            onChange={(e) => setLimitHours(e.target.value)}
            placeholder="All"
            className={`w-full h-9 rounded-xl border px-2.5 text-sm outline-none ${
              limitInvalid ? "border-red-300" : "border-gray-200 focus:border-violet-400"
            }`}
          />
        </label>
        <label className="block">
          <span className="block text-[11px] text-gray-400 mb-1">Note to employee</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            placeholder="Optional"
            className="w-full h-9 rounded-xl border border-gray-200 px-2.5 text-sm outline-none focus:border-violet-400"
          />
        </label>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={reviewMutation.isPending}
          onClick={() => handleReview("rejected")}
          className="flex-1 h-9 rounded-xl text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-50"
        >
          Reject
        </button>
        <button
          type="button"
          disabled={reviewMutation.isPending || limitInvalid}
          onClick={() => handleReview("approved")}
          className="flex-1 h-9 rounded-xl text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50"
        >
          {limitHours !== "" && !limitInvalid ? `Approve ${limit} h` : "Approve"}
        </button>
      </div>
    </div>
  );
};

const AttendanceRequestsDrawer = ({
  isOpen,
  onClose,
  requests = [],
  isLoading,
  showCorrections = true,
  overtimeRequests = [],
  overtimeLoading = false,
  showOvertime = false,
}) => {
  const reviewMutation = useReviewAttendanceCorrection();
  const corrections = showCorrections ? requests : [];
  const overtime = showOvertime ? overtimeRequests : [];
  const pendingCount = corrections.length + overtime.length;
  const loading = (showCorrections && isLoading) || (showOvertime && overtimeLoading);

  const handleReview = async (record, status) => {
    try {
      await reviewMutation.mutateAsync({
        attendanceId: record._id,
        data: { status },
      });
      toast.success(
        status === "approved" ? "Request approved" : "Request rejected"
      );
    } catch (error) {
      toast.error(error?.message || "Failed to update request");
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-[80] backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      <div
        className={`fixed top-0 right-0 h-full w-full sm:w-[420px] bg-[#F8FAFC] z-[90] shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="p-5 border-b border-gray-100 bg-white flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-gray-900">
                Attendance requests
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {pendingCount} pending
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:bg-gray-50 hover:text-gray-600"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loading && pendingCount === 0 ? (
              <div className="flex items-center justify-center h-40 text-sm text-gray-500">
                Loading requests...
              </div>
            ) : pendingCount === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-gray-400">
                <FiClock className="w-8 h-8 mb-2" />
                <p className="text-sm">No pending requests</p>
              </div>
            ) : (
              <>
              {overtime.length > 0 && (
                <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  Overtime ({overtime.length})
                </p>
              )}
              {overtime.map((request) => (
                <OvertimeCard key={request._id} request={request} />
              ))}
              {corrections.length > 0 && (
                <p className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  Time changes ({corrections.length})
                </p>
              )}
              {corrections.map((record) => {
                const name = employeeName(record.employee);
                const request = record.correctionRequest || {};
                const dateLabel = record.date
                  ? format(companyDayDate(record.date), "EEE, MMM d")
                  : "";

                return (
                  <div
                    key={record._id}
                    className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-[#3F8CFF] text-white flex items-center justify-center shrink-0">
                        {record.employee?.profileImage ? (
                          <img
                            src={record.employee.profileImage}
                            alt={name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-medium">
                            {name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {name}
                        </p>
                        <p className="text-xs text-gray-500">{dateLabel}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                      <div className="rounded-xl bg-[#F7F9FC] p-2.5">
                        <p className="text-gray-400 mb-1">Current</p>
                        <p className="font-medium text-gray-800">
                          {formatAttendanceTime(record.clockInTime)} –{" "}
                          {formatAttendanceTime(record.clockOutTime)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-2.5">
                        <p className="text-amber-600 mb-1">Requested</p>
                        <p className="font-medium text-amber-800">
                          {formatAttendanceTime(request.requestedClockInTime)} –{" "}
                          {formatAttendanceTime(request.requestedClockOutTime)}
                        </p>
                      </div>
                    </div>

                    {request.reason && (
                      <p className="text-xs text-gray-600 mb-3">
                        {request.reason}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={reviewMutation.isPending}
                        onClick={() => handleReview(record, "rejected")}
                        className="flex-1 h-9 rounded-xl text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={reviewMutation.isPending}
                        onClick={() => handleReview(record, "approved")}
                        className="flex-1 h-9 rounded-xl text-sm font-medium text-white bg-[#3F8CFF] hover:bg-blue-600 disabled:opacity-50"
                      >
                        Approve
                      </button>
                    </div>
                  </div>
                );
              })}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default AttendanceRequestsDrawer;
