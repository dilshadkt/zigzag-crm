import React, { useState } from "react";
import { RiMoreLine, RiTimeLine, RiCalendarCheckLine, RiCloseCircleLine } from "react-icons/ri";
import { FaCheck, FaTimes, FaEdit } from "react-icons/fa";
import { format, differenceInCalendarDays } from "date-fns";
import ApprovalMenu from "./ApprovalMenu";
import ModifyDatesModal from "./ModifyDatesModal";
import MedicalDocumentBox from "./MedicalDocumentBox";
import { medicalDocumentState } from "../../../utils/leaveEntitlement";
import { WorkedDayRecord } from "./WorkedDay";
import { workedDayLabel } from "../../../utils/compOff";
import OverlappingTasks from "./OverlappingTasks";
import { useGetEmployeeVacations } from "../hooks/useVacations";

const StatusBadge = ({ status }) => {
  const styles = {
    pending: "bg-amber-50 text-amber-600 border-amber-100",
    approved: "bg-emerald-50 text-emerald-600 border-emerald-100",
    rejected: "bg-rose-50 text-rose-600 border-rose-100",
    cancelled: "bg-gray-50 text-gray-400 border-gray-100",
  };

  const icons = {
    pending: <RiTimeLine className="w-3 h-3" />,
    approved: <RiCalendarCheckLine className="w-3 h-3" />,
    rejected: <RiCloseCircleLine className="w-3 h-3" />,
    cancelled: <RiCloseCircleLine className="w-3 h-3" />,
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wider ${styles[status] || styles.pending}`}>
      {icons[status] || icons.pending}
      {status}
    </span>
  );
};

// "Full day", "Half day · First half" or "3 days"
const leaveLengthLabel = (request) => {
  if (request.isHalfDay) {
    const part =
      request.halfDayType === "second_half"
        ? "Second half"
        : request.halfDayType === "first_half"
          ? "First half"
          : "";
    return part ? `Half day · ${part}` : "Half day";
  }
  const days = differenceInCalendarDays(new Date(request.endDate), new Date(request.startDate)) + 1;
  return days > 1 ? `${days} days` : "Full day";
};

// "Dec 02, 2026, 3:45 PM"
const formatStamp = (value) => format(new Date(value), "MMM dd, yyyy, h:mm a");

const mapEmployeeVacations =(vacations = []) =>
  vacations.map((vacation) => ({
    id: vacation.id || vacation._id,
    type: vacation.type,
    compOffFor: vacation.compOffFor || null,
    status: vacation.status,
    startDate: vacation.startDate,
    endDate: vacation.endDate,
    originalStartDate: vacation.originalStartDate,
    originalEndDate: vacation.originalEndDate,
    isHalfDay: vacation.isHalfDay || false,
    halfDayType: vacation.halfDayType || null,
    reason: vacation.reason,
    medicalDocument: vacation.medicalDocument || null,
    createdAt: vacation.createdAt || null,
    decidedAt: vacation.decidedAt || null,
    approvedByName:
      vacation.approvedByName ||
      (vacation.approvedBy
        ? `${vacation.approvedBy.firstName || ""} ${vacation.approvedBy.lastName || ""}`.trim() || null
        : null),
    project: vacation.project
      ? { id: vacation.project.id || vacation.project._id, name: vacation.project.name }
      : null,
  }));

const VacationCard = ({
  item,
  updateStatus,
  canApproveVacations,
  canModifyVacations,
  onModifyRequest,
  currentUserId,
  onEditMyRequest,
  onCancelMyRequest,
  month,
  year,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAllRequests, setShowAllRequests] = useState(false);
  const [modifyingRequest, setModifyingRequest] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [ownerEditing, setOwnerEditing] = useState(null);

  const employeeId = item.employee?.id || item.employee?._id;
  const isOwnCard = !!currentUserId && String(employeeId) === String(currentUserId);
  // Expanding a card lists the same month as the board, not the person's whole history
  const { data: extraData, isLoading: isLoadingExtra } = useGetEmployeeVacations(
    showAllRequests ? employeeId : null,
    month,
    year
  );

  const vacationRequests = showAllRequests && extraData?.vacations
    ? mapEmployeeVacations(extraData.vacations)
    : item.vacationRequests || [];

  const pendingRequests = vacationRequests.filter((req) => req.status === "pending");
  const otherRequests = vacationRequests.filter((req) => req.status !== "pending");
  const visibleRequests = showAllRequests
    ? [...pendingRequests, ...otherRequests]
    : [...pendingRequests, ...otherRequests.slice(0, 2)];
  const hasMoreRequests = item.hasMoreRequests || otherRequests.length > 2;

  const hasReason = (request) => Boolean(request?.reason?.trim());
  // Long sick leave waits for a medical document (missing, or HR asked for another)
  const waitsForDocument = (request) =>
    ["missing", "rejected"].includes(medicalDocumentState(request));
  const approveBlock = (request) =>
    !hasReason(request)
      ? "No reason given"
      : waitsForDocument(request)
        ? "Waiting for the medical document"
        : "";

  // The API's reason for refusing (no reason given, not enough days, ...)
  const showError = (error, fallback) =>
    window.alert(error?.response?.data?.message || fallback);

  const handleApprove = async (requestId) => {
    const request = vacationRequests.find((req) => req.id === requestId);
    if (!hasReason(request)) {
      window.alert("This leave request has no reason, so it cannot be approved. Add a reason to it first, or reject it.");
      return;
    }
    if (waitsForDocument(request)) {
      window.alert("Sick leave of more than 2 days needs a medical document before it can be approved. Upload it for the employee, or change the leave type.");
      return;
    }
    setProcessingId(requestId);
    try {
      await updateStatus({ vacationId: requestId, status: "approved" });
    } catch (error) {
      showError(error, "Could not approve this leave request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId) => {
    setProcessingId(requestId);
    try {
      await updateStatus({ vacationId: requestId, status: "rejected" });
    } catch (error) {
      showError(error, "Could not reject this leave request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleModifyOpen = (request) => { setModifyingRequest(request); setMenuOpen(false); };

  const handleCancel = async (requestId, { confirm = false } = {}) => {
    if (confirm && !window.confirm("Cancel this approved leave? The employee will no longer be on leave for these dates.")) return;
    setProcessingId(requestId);
    try {
      await updateStatus({ vacationId: requestId, status: "cancelled" });
    } catch (error) {
      showError(error, "Could not cancel this leave request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const canOwnerCancel = (request) =>
    request.status === "pending" ||
    (request.status === "approved" && new Date(request.startDate) >= new Date(new Date().setHours(0, 0, 0, 0)));

  const handleOwnerCancel = async (requestId) => {
    if (!window.confirm("Cancel this leave request?")) return;
    setProcessingId(requestId);
    try {
      await onCancelMyRequest(requestId);
    } catch (error) {
      showError(error, "Could not cancel this leave request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  // Approvers can still change or cancel leave after it was approved
  const canAdminEditApproved = (request) => request.status === "approved" && canModifyVacations;
  const canAdminCancelApproved = (request) => request.status === "approved" && canApproveVacations;

  const handleModifySave = (requestId, newDates) => {
    if (!onModifyRequest) return Promise.resolve();
    return onModifyRequest(requestId, newDates);
  };

  return (
    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all overflow-hidden">
      {/* Header Info */}
      <div className="p-4 flex items-center justify-between bg-gray-50/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden border-2 border-white shadow-sm">
            {item.employee.profileImage ? (
              <img src={item.employee.profileImage} alt={item.employee.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-indigo-600 font-bold text-sm">{item.employee.name.charAt(0)}</span>
            )}
          </div>
          <div>
            <h4 className="text-[13px] font-bold text-gray-800">{item.employee.name}</h4>
            {item.employee.isOnProbation && (
              <span className="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-700">
                Probation
              </span>
            )}
            <div className="flex items-center gap-3 mt-0.5 flex-wrap">
              <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Cas: <span className="text-gray-600">{item?.vacations?.vacation || 0}d</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                Sick: <span className="text-gray-600">{item?.vacations?.sick_leave || 0}d</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                Rem: <span className="text-gray-600">{item?.vacations?.remote_work || 0}d</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                Unpaid: <span className="text-gray-600">{item?.vacations?.unpaid_leave || 0}d</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Duty: <span className="text-gray-600">{item?.vacations?.on_duty || 0}d</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                Comp: <span className="text-gray-600">{item?.vacations?.comp_off || 0}d</span>
              </span>
            </div>
          </div>
        </div>

        {canApproveVacations && pendingRequests.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
            >
              <RiMoreLine size={18} />
            </button>
            <ApprovalMenu
              isOpen={menuOpen}
              setIsOpen={setMenuOpen}
              onApprove={() => handleApprove(pendingRequests[0].id)}
              onModify={() => handleModifyOpen(pendingRequests[0])}
              onReject={() => handleReject(pendingRequests[0].id)}
              onCancel={() => handleCancel(pendingRequests[0].id)}
            />
          </div>
        )}
      </div>

      {/* Requests Section */}
      {(pendingRequests.length > 0 || otherRequests.length > 0 || hasMoreRequests) && (
        <div className="p-3 border-t border-gray-50 bg-white">
          <div className="space-y-2">
            {visibleRequests.map((request) => (
              <div
                key={request.id}
                className={`flex items-start justify-between p-3 rounded-xl border transition-all ${
                  request.status === "pending" 
                    ? "bg-amber-50/30 border-amber-100 shadow-sm" 
                    : "bg-white border-gray-100"
                }`}
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-gray-700 capitalize">
                      {request.type === "vacation"
                        ? "Casual Leave"
                        : request.type.replace("_", " ")}
                    </span>
                    <StatusBadge status={request.status} />
                  </div>
                  <div className="text-[10px] text-gray-500 font-medium flex items-center gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <RiCalendarCheckLine className="w-3 h-3 text-gray-400" />
                      {format(new Date(request.startDate), "MMM dd")} — {format(new Date(request.endDate), "MMM dd, yyyy")}
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                        request.isHalfDay
                          ? "bg-violet-50 text-violet-600 border-violet-100"
                          : "bg-sky-50 text-sky-600 border-sky-100"
                      }`}
                    >
                      {leaveLengthLabel(request)}
                    </span>
                    {request.originalStartDate && request.originalEndDate &&
                     (format(new Date(request.startDate), "yyyy-MM-dd") !== format(new Date(request.originalStartDate), "yyyy-MM-dd") ||
                      format(new Date(request.endDate), "yyyy-MM-dd") !== format(new Date(request.originalEndDate), "yyyy-MM-dd")) && (
                      <span className="text-[9px] text-amber-500 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 italic">
                        Originally: {format(new Date(request.originalStartDate), "MMM dd")} - {format(new Date(request.originalEndDate), "MMM dd")}
                      </span>
                    )}
                    {request.project && (
                      <span className="flex items-center gap-1 ml-1 pl-2 border-l border-gray-200 text-indigo-500">
                        {request.project.name}
                      </span>
                    )}
                  </div>

                  {request.type === "comp_off" && request.compOffFor && (
                    <div>
                      <p className="text-[10px] text-gray-500 leading-snug">
                        <span className="font-semibold text-gray-600">For work on: </span>
                        {workedDayLabel(request.compOffFor)}
                      </p>
                      {request.status === "pending" && (isOwnCard || canApproveVacations) && (
                        <WorkedDayRecord
                          date={request.compOffFor.slice(0, 10)}
                          employeeId={isOwnCard ? null : employeeId}
                          excludeId={request.id}
                        />
                      )}
                    </div>
                  )}

                  {request.createdAt && (
                    <p className="text-[10px] text-gray-500 leading-snug">
                      <span className="font-semibold text-gray-600">Applied on: </span>
                      {formatStamp(request.createdAt)}
                    </p>
                  )}

                  {(request.status === "approved" || request.status === "rejected") &&
                    (request.approvedByName || request.decidedAt) && (
                    <p className="text-[10px] text-gray-500 leading-snug">
                      <span className="font-semibold text-gray-600">
                        {request.status === "approved" ? "Approved" : "Rejected"}
                        {request.approvedByName ? " by: " : " on: "}
                      </span>
                      {request.approvedByName}
                      {request.approvedByName && request.decidedAt ? " · " : ""}
                      {request.decidedAt ? formatStamp(request.decidedAt) : ""}
                    </p>
                  )}

                  {request.reason?.trim() && (
                    <p
                      className="text-[10px] text-gray-500 leading-snug whitespace-pre-line break-words"
                      title={request.reason}
                    >
                      <span className="font-semibold text-gray-600">Reason: </span>
                      {request.reason}
                    </p>
                  )}
                  {request.status === "pending" && !hasReason(request) && (
                    <p className="text-[10px] font-semibold text-rose-500 leading-snug">
                      No reason given, so this cannot be approved.
                    </p>
                  )}

                  <MedicalDocumentBox
                    request={request}
                    canUpload={isOwnCard || canApproveVacations}
                    canReview={canApproveVacations}
                  />

                  {/* Overlapping Tasks integration */}
                  <OverlappingTasks vacationId={request.id} canPlanCover={canApproveVacations} />
                </div>

                <div className="flex items-center gap-1.5 self-start">
                  {request.status === "pending" && canApproveVacations ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleApprove(request.id)}
                        disabled={processingId === request.id || Boolean(approveBlock(request))}
                        className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center hover:bg-emerald-600 shadow-sm shadow-emerald-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        title={approveBlock(request) || "Approve"}
                      >
                        {processingId === request.id ? (
                          <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <FaCheck size={10} />
                        )}
                      </button>
                      <button
                        onClick={() => handleReject(request.id)}
                        disabled={processingId === request.id}
                        className="w-7 h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center hover:bg-rose-600 shadow-sm shadow-rose-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Reject"
                      >
                        {processingId === request.id ? (
                          <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <FaTimes size={10} />
                        )}
                      </button>
                      {canModifyVacations && (
                        <button
                          onClick={() => handleModifyOpen(request)}
                          className="w-7 h-7 rounded-lg bg-blue-500 text-white flex items-center justify-center hover:bg-blue-600 shadow-sm shadow-blue-100 transition-all"
                          title="Modify"
                        >
                          <FaEdit size={10} />
                        </button>
                      )}
                    </div>
                  ) : request.status === "pending" && canModifyVacations ? (
                    <button
                      onClick={() => handleCancel(request.id)}
                      disabled={processingId === request.id}
                      className="text-[10px] font-bold text-gray-400 hover:text-rose-500 px-2 py-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {processingId === request.id ? "Cancelling..." : "Cancel"}
                    </button>
                  ) : null}

                  {/* Approved leave: edit and cancel for people who can approve / edit leave */}
                  {(canAdminEditApproved(request) || canAdminCancelApproved(request)) && (
                    <div className="flex items-center gap-1">
                      {canAdminEditApproved(request) && (
                        <button
                          onClick={() => handleModifyOpen(request)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-500 hover:text-blue-600 px-2 py-1 transition-colors"
                          title="Edit leave"
                        >
                          <FaEdit size={10} /> Edit
                        </button>
                      )}
                      {canAdminCancelApproved(request) && (
                        <button
                          onClick={() => handleCancel(request.id, { confirm: true })}
                          disabled={processingId === request.id}
                          className="text-[10px] font-bold text-gray-400 hover:text-rose-500 px-2 py-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {processingId === request.id ? "Cancelling..." : "Cancel leave"}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Requester's own controls: edit dates while pending, cancel until it starts */}
                  {isOwnCard &&
                    !(request.status === "pending" && (canApproveVacations || canModifyVacations)) &&
                    !(canAdminEditApproved(request) || canAdminCancelApproved(request)) && (
                    <div className="flex items-center gap-1">
                      {request.status === "pending" && onEditMyRequest && (
                        <button
                          onClick={() => setOwnerEditing(request)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-500 hover:text-blue-600 px-2 py-1 transition-colors"
                          title="Edit dates"
                        >
                          <FaEdit size={10} /> Edit
                        </button>
                      )}
                      {canOwnerCancel(request) && onCancelMyRequest && (
                        <button
                          onClick={() => handleOwnerCancel(request.id)}
                          disabled={processingId === request.id}
                          className="text-[10px] font-bold text-gray-400 hover:text-rose-500 px-2 py-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {processingId === request.id ? "Cancelling..." : "Cancel"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {(hasMoreRequests || showAllRequests) && (
            <button
              onClick={() => setShowAllRequests((open) => !open)}
              className="mt-2 w-full text-[11px] font-semibold text-indigo-500 hover:text-indigo-600 py-1.5"
            >
              {isLoadingExtra
                ? "Loading..."
                : showAllRequests
                ? "Show less"
                : `Show all requests${item.requestCount ? ` (${item.requestCount})` : ""}`}
            </button>
          )}
        </div>
      )}

      {ownerEditing && (
        <ModifyDatesModal
          isOpen={true}
          ownerEdit
          employeeId={employeeId}
          onClose={() => setOwnerEditing(null)}
          request={ownerEditing}
          onSave={(data) => onEditMyRequest(ownerEditing.id, data)}
        />
      )}

      {/* Modify dates modal */}
      {modifyingRequest && (
        <ModifyDatesModal
          isOpen={true}
          employeeId={employeeId}
          onClose={() => setModifyingRequest(null)}
          request={modifyingRequest}
          onSave={(newDates) => handleModifySave(modifyingRequest.id, newDates)}
        />
      )}
    </div>
  );
};

export default VacationCard;
