import React, { useState } from "react";
import { FiCheck, FiX } from "react-icons/fi";
import { useAttention } from "../../../components/dashboard/attention/api";
import { useUpdateVacationStatus } from "../hooks/useVacations";
import MedicalDocumentBox from "./MedicalDocumentBox";

const dayLabel = (key) =>
  new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/**
 * From the dashboard's "Needs your attention": a waiting sick leave of more
 * than 2 days. HR checks the medical document (or uploads it for the employee),
 * then approves the leave, asks for another document, or rejects the leave.
 */
const MedicalReviewWindow = ({ item, onClose }) => {
  // Read the item again after an upload or a request for another document
  const { data } = useAttention(true);
  const live = data?.items?.find((i) => i.key === item.key) || item;
  const updateStatus = useUpdateVacationStatus();
  const [error, setError] = useState("");

  const request = {
    _id: live.vacationId,
    type: "sick_leave",
    status: "pending",
    startDate: live.startKey,
    endDate: live.endKey,
    isHalfDay: false,
    medicalDocument: live.document,
  };
  const canApprove = live.docState === "submitted";

  const decide = async (status) => {
    if (status === "rejected" && !window.confirm(`Reject ${live.name}'s sick leave?`)) return;
    setError("");
    try {
      await updateStatus.mutateAsync({ vacationId: live.vacationId, status });
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || "That did not work. Please try again.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[81] flex items-center justify-center bg-slate-900/40 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-md flex-col rounded-[24px] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        data-testid="medical-review"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-800">Sick leave · {live.name}</h2>
            <p className="text-[12px] font-medium text-slate-500">
              {live.startKey === live.endKey
                ? dayLabel(live.startKey)
                : `${dayLabel(live.startKey)} to ${dayLabel(live.endKey)}`}{" "}
              · {live.days} days
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-50 p-2 text-slate-400 hover:text-slate-600"
            aria-label="Close"
          >
            <FiX />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {live.reason && (
            <p className="mb-2 whitespace-pre-line break-words text-[12px] text-slate-600">
              <span className="font-semibold text-slate-700">Reason: </span>
              {live.reason}
            </p>
          )}
          <MedicalDocumentBox request={request} canUpload canReview />
        </div>

        {error && <p className="mt-2 text-[11px] font-bold text-rose-600">{error}</p>}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => decide("approved")}
            disabled={!canApprove || updateStatus.isPending}
            title={canApprove ? "" : "Waiting for the medical document"}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="medical-approve"
          >
            <FiCheck /> Approve leave
          </button>
          <button
            type="button"
            onClick={() => decide("rejected")}
            disabled={updateStatus.isPending}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
          >
            Reject leave
          </button>
        </div>
        {!canApprove && (
          <p className="mt-2 text-center text-[10px] font-medium text-slate-400">
            The leave can be approved once a medical document is uploaded. To grant it without one, change it to
            another leave type on the Leave page.
          </p>
        )}
      </div>
    </div>
  );
};

export default MedicalReviewWindow;
