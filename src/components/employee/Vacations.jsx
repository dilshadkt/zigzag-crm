import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { useGetEmployeeVacations, useGetLeavePolicy, useUpdateProfile } from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import Progress from "../shared/progress";
import LeaveCard from "../shared/LeaveCard";
import ProbationTrack from "./ProbationTrack";
import ExtendProbationModal from "./ExtendProbationModal";
import EndProbationModal from "./EndProbationModal";
import {
  formatLeaveBalance,
  getLeaveLimits,
  getProbationTrack,
  isOnProbation,
} from "../../utils/leaveEntitlement";

const Vacations = ({ employeeId, employee, canEdit = false }) => {
  const [currentDate] = useState(new Date());
  const currentYear = currentDate.getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const joinedYear = employee?.joiningDate
    ? new Date(employee.joiningDate).getFullYear()
    : currentYear - 2;
  const yearOptions = Array.from(
    { length: Math.max(1, currentYear - Math.min(joinedYear, currentYear) + 1) },
    (_, i) => currentYear - i
  );
  const [isEditingQuotas, setIsEditingQuotas] = useState(false);
  const [quotaDraft, setQuotaDraft] = useState({
    vacation: "",
    sick_leave: "",
    remote_work: "",
    unpaid_leave: "",
  });
  const [showExtendProbation, setShowExtendProbation] = useState(false);
  const [showEndProbation, setShowEndProbation] = useState(false);

  const { data, isLoading } = useGetEmployeeVacations(
    employeeId,
    undefined,
    selectedYear
  );

  const { user } = useAuth();
  const { data: leavePolicy } = useGetLeavePolicy(user?.company);
  const updateProfileMutation = useUpdateProfile(undefined, employeeId);

  const employeeRecord = employee || data?.employee || {};
  const onProbation = isOnProbation(employeeRecord);
  const probationTrack = getProbationTrack(employeeRecord);
  const showProbationHistory =
    onProbation || Boolean(probationTrack?.hasProbationHistory);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-4 border-[#E6EBF5] border-t-[#3F8CFF] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center w-full h-full flex items-center justify-center text-gray-500">
        No vacation data found for this employee
      </div>
    );
  }

  // Balance counts pending requests too, so a request reserves its days.
  const { vacations } = data;
  const summary = data.used || data.summary;
  const limits = getLeaveLimits(employeeRecord, leavePolicy || []);

  const startQuotaEdit = () => {
    setQuotaDraft({
      vacation: String(limits.vacation ?? 0),
      sick_leave: String(limits.sick_leave ?? 0),
      remote_work: String(limits.remote_work ?? 0),
      unpaid_leave: limits.unpaid_leave == null ? "" : String(limits.unpaid_leave),
    });
    setIsEditingQuotas(true);
  };

  const saveQuotas = async () => {
    const vacation = Number(quotaDraft.vacation);
    const sickLeave = Number(quotaDraft.sick_leave);
    const remoteWork = Number(quotaDraft.remote_work);

    const unpaid = quotaDraft.unpaid_leave === "" ? null : Number(quotaDraft.unpaid_leave);

    if ([vacation, sickLeave, remoteWork, unpaid ?? 0].some((value) => !Number.isFinite(value) || value < 0)) {
      toast.error("Leave days must be valid numbers of 0 or more");
      return;
    }

    // A figure left as it was keeps following the company policy, unless the
    // employee already had their own
    const own = employeeRecord.leaveQuotas || {};
    const keep = (key, value) => (value === (limits[key] ?? null) ? own[key] ?? null : value);

    try {
      await updateProfileMutation.mutateAsync({
        leaveQuotas: {
          vacation: keep("vacation", vacation),
          sick_leave: keep("sick_leave", sickLeave),
          remote_work: keep("remote_work", remoteWork),
          unpaid_leave: keep("unpaid_leave", unpaid),
        },
      });
      toast.success("Leave days updated");
      setIsEditingQuotas(false);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to update leave days");
    }
  };

  const remaining = {
    vacation: Math.max(0, limits.vacation - (summary?.vacation || 0)),
    sick_leave: Math.max(0, limits.sick_leave - (summary?.sick_leave || 0)),
    remote_work: Math.max(0, limits.remote_work - (summary?.remote_work || 0)),
    unpaid_leave:
      limits.unpaid_leave == null
        ? null
        : Math.max(0, limits.unpaid_leave - (summary?.unpaid_leave || 0)),
  };

  return (
    <div className="flex flex-col w-full h-full min-h-0 overflow-y-auto pr-1">
      {showProbationHistory && (
        <div className="mb-5 space-y-4">
          <ProbationTrack
            employee={employeeRecord}
            employeeId={employeeId}
            canEdit={canEdit}
          />
          {onProbation && canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowEndProbation(true)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
              >
                End probation
              </button>
              <button
                type="button"
                onClick={() => setShowExtendProbation(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-50 text-amber-700 text-sm font-semibold hover:bg-amber-100 transition-colors"
              >
                Extend probation
              </button>
            </div>
          )}
          {onProbation && (
            <div className="bg-white rounded-3xl p-6">
              <h3 className="text-base font-semibold text-gray-800 mb-1">
                {probationTrack?.isExpired
                  ? "Probation period has ended"
                  : "Don't have paid leave in probation"}
              </h3>
              <p className="text-sm text-gray-500 mb-5">
                {probationTrack?.isExpired
                  ? "End probation to make this employee active and recalculate leave from company policy, or extend the probation period."
                  : "Vacation, sick leave, and remote work are locked until probation ends. Unpaid leave can still be requested."}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <LeaveBalanceCard
                  title="Unpaid Leave"
                  remaining={remaining.unpaid_leave ?? "∞"}
                  limit={limits.unpaid_leave}
                  color="#64748B"
                  subtitle={
                    limits.unpaid_leave == null
                      ? "Available during probation"
                      : formatLeaveBalance(remaining.unpaid_leave, limits.unpaid_leave)
                  }
                />
                <div className="p-6 rounded-3xl bg-slate-50 border border-dashed border-slate-200">
                  <h4 className="font-semibold text-gray-700">Paid leave</h4>
                  <p className="text-xs text-gray-400 mt-1">
                    Vacation, sick leave, and remote work unlock after probation ends.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!onProbation && (
        <>
          {canEdit && (
            <div className="flex justify-end mb-3">
              {isEditingQuotas ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingQuotas(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-white rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveQuotas}
                    disabled={updateProfileMutation.isLoading}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#3F8CFF] rounded-xl disabled:opacity-50"
                  >
                    {updateProfileMutation.isLoading ? "Saving..." : "Save leave days"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startQuotaEdit}
                  className="px-4 py-2 text-sm font-medium text-[#3F8CFF] bg-white rounded-xl"
                >
                  Alter vacation
                </button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-5">
            <LeaveBalanceCard
              title="Casual Leave"
              remaining={remaining.vacation}
              limit={limits.vacation}
              color="#15C0E6"
              isEditing={isEditingQuotas}
              editValue={quotaDraft.vacation}
              onChange={(value) =>
                setQuotaDraft((prev) => ({ ...prev, vacation: value }))
              }
            />
            <LeaveBalanceCard
              title="Sick Leave"
              remaining={remaining.sick_leave}
              limit={limits.sick_leave}
              color="#F65160"
              isEditing={isEditingQuotas}
              editValue={quotaDraft.sick_leave}
              onChange={(value) =>
                setQuotaDraft((prev) => ({ ...prev, sick_leave: value }))
              }
            />
            <LeaveBalanceCard
              title="Work Remotely"
              remaining={remaining.remote_work}
              limit={limits.remote_work}
              color="#6D5DD3"
              isEditing={isEditingQuotas}
              editValue={quotaDraft.remote_work}
              onChange={(value) =>
                setQuotaDraft((prev) => ({ ...prev, remote_work: value }))
              }
            />
            <LeaveBalanceCard
              title="Unpaid Leave"
              remaining={remaining.unpaid_leave ?? "∞"}
              limit={limits.unpaid_leave}
              color="#64748B"
              subtitle={limits.unpaid_leave == null ? `${summary?.unpaid_leave || 0} days used, no limit` : undefined}
              isEditing={isEditingQuotas}
              editValue={quotaDraft.unpaid_leave}
              onChange={(value) =>
                setQuotaDraft((prev) => ({ ...prev, unpaid_leave: value }))
              }
            />
            <LeaveBalanceCard
              title="On Duty"
              remaining={summary?.on_duty || 0}
              limit={null}
              color="#F59E0B"
              subtitle="Days this year, counted as work"
            />
            <LeaveBalanceCard
              title="Comp-Off"
              remaining={summary?.comp_off || 0}
              limit={null}
              color="#14B8A6"
              subtitle="Days this year, paid, for days worked"
            />
          </div>
        </>
      )}
      <div className="flex items-center justify-between my-3 mx-1">
        <h3 className="text-sm font-bold text-gray-600">
          Leave Requests ({selectedYear})
        </h3>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="text-sm border border-gray-200 rounded-lg px-2 py-1 bg-white text-gray-700"
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <div className="w-full pb-4">
        {vacations && vacations.length > 0 ? (
          vacations.map((vacation) => (
            <LeaveCard
              key={vacation._id}
              request={{
                id: vacation._id,
                type: vacation.type,
                compOffFor: vacation.compOffFor,
                status: vacation.status,
                startDate: vacation.startDate,
                endDate: vacation.endDate,
                duration: vacation.durationDays,
                reason: vacation.reason,
                project: vacation.project?.name,
                createdAt: vacation.createdAt,
                decidedAt: vacation.decidedAt,
                approvedBy:
                  vacation.approvedByName ||
                  (vacation.approvedBy
                    ? `${vacation.approvedBy.firstName || ""} ${vacation.approvedBy.lastName || ""}`.trim()
                    : null),
              }}
            />
          ))
        ) : (
          <div className="bg-white min-h-[120px] flexCenter rounded-3xl p-6 text-center text-gray-500">
            No vacation requests found
          </div>
        )}
      </div>

      {showExtendProbation && (
        <ExtendProbationModal
          employee={employeeRecord}
          employeeId={employeeId}
          onClose={() => setShowExtendProbation(false)}
        />
      )}
      {showEndProbation && (
        <EndProbationModal
          employee={employeeRecord}
          employeeId={employeeId}
          onClose={() => setShowEndProbation(false)}
        />
      )}
    </div>
  );
};

const LeaveBalanceCard = ({
  title,
  remaining,
  limit,
  color,
  isEditing,
  editValue,
  onChange,
  subtitle,
}) => (
  <div className="p-6 rounded-3xl bg-white">
    <div className="flex flex-col">
      <div className="flex items-center w-fit relative justify-start">
        <Progress
          size={62}
          currentValue={typeof remaining === "number" ? remaining : 1}
          target={limit || 1}
          DefaultPathColor={color}
        />
        <span
          className="absolute w-fit h-fit m-auto top-0 left-0 right-0 bottom-0
         flexCenter text-2xl font-semibold"
          style={{ color }}
        >
          {remaining}
        </span>
      </div>
      <h4 className="mt-3 mb-1 font-semibold text-gray-800">{title}</h4>
      {isEditing ? (
        <label className="text-xs text-gray-400 font-medium">
          Yearly days
          <input
            type="number"
            min="0"
            value={editValue}
            onChange={(event) => onChange(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#D8E0F0] px-3 py-2 text-sm text-[#0A1629] outline-none focus:border-[#3F8CFF]"
          />
        </label>
      ) : (
        <p className="text-xs text-gray-400 font-medium">
          {subtitle || formatLeaveBalance(remaining, limit)}
        </p>
      )}
    </div>
  </div>
);

export default Vacations;
