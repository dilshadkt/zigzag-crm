import React, { useState, useEffect, useCallback, useRef } from "react";
import { canSendAgain, getCurrentClientReview, needsResend } from "../../../lib/clientReview";
import { useUpdateSubTaskById, useCreateReworkEvent, useMarkSentToClient } from "../../../api/hooks";
import { formatDistanceToNow } from "date-fns";
import ReworkReasonModal from "../../shared/reworkReasonModal";
import WorkLinkModal from "../../shared/workLinkModal";
import CampaignReportModal from "../../shared/campaignReportModal";
import CategoryFieldsModal from "../../shared/CategoryFieldsModal";
import ShootSubmitModal from "../../shared/ShootSubmitModal";
import SendToClientModal from "../../shared/SendToClientModal";
import { CLIENT_PREVIEW_ENABLED } from "../../../constants/clientPreview";
import { toast } from "react-hot-toast";
import { FiPlay, FiPause, FiSend, FiCheck, FiRotateCcw, FiChevronRight, FiFileText, FiImage, FiLink } from "react-icons/fi";
import { buildReviewLink, copyText } from "../../../lib/reviewLink";
import { useSubmitSubTaskCampaignReport } from "../../../api/campaignDetails";
import {
  getSubTaskCategoryFields,
  needsCategoryFieldsForReview,
} from "../../../utils/categoryFields";
import {
  isShootSessionSubtask,
  getShootWorkType,
  withFootageLink,
} from "../../../utils/shootSession";

// Statuses a work link is logged under when it is submitted for review
const REVIEW_SUBMISSION_STATUSES = ["on-review", "approved", "client-approved", "completed"];

/**
 * SubtaskActionBar — replaces the status dropdown for assigned employees
 * and shows reviewer actions for admins/reporters/managers.
 *
 * Modes:
 *  - employee: Start / Pause / Resume / Timer / Submit for Review
 *  - reviewer: Approve / Reject / Forward to Client
 */
// "Send to client" until the work has gone out, then who sent it and when.
// After a change it asks to be sent again.
// Same state as the Client Review page (sentToClientAt / sentToClientBy).
const SentToClientControl = ({ subtask, onOpen, onSendAgain, isSending }) => {
  const sendAgainButton = (
    <button
      type="button"
      onClick={onSendAgain}
      disabled={isSending}
      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
    >
      <FiSend className="w-3.5 h-3.5" />
      {isSending ? "Sending..." : "Send to client again"}
    </button>
  );

  // The work changed after the last send: the client has not seen this version
  if (needsResend(subtask)) {
    return (
      <>
        {sendAgainButton}
        <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
          Updated since it was sent on{" "}
          {new Date(subtask.sentToClientAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </span>
      </>
    );
  }

  if (subtask.sentToClientAt) {
    const hasPreview = Boolean(subtask.clientPreview?.url);
    const sender = [subtask.sentToClientBy?.firstName, subtask.sentToClientBy?.lastName]
      .filter(Boolean)
      .join(" ");
    let timeAgo = "";
    try {
      timeAgo = formatDistanceToNow(new Date(subtask.sentToClientAt), {
        addSuffix: true,
      }).replace("about ", "");
    } catch {
      timeAgo = "";
    }
    const clientReview = getCurrentClientReview(subtask);
    const decision = clientReview?.decision;
    return (
      <>
      <span className="inline-flex max-w-full items-center gap-1.5">
        <span
          className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-teal-100 px-3 py-1.5 text-xs font-semibold text-teal-800"
          title={`Sent to client${sender ? ` by ${sender}` : ""} on ${new Date(
            subtask.sentToClientAt
          ).toLocaleString()}`}
        >
          <FiSend className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            Sent to client{sender ? ` · ${sender}` : ""}{timeAgo ? ` · ${timeAgo}` : ""}
          </span>
        </span>
        <button
          type="button"
          onClick={async () => {
            const ok = await copyText(buildReviewLink(subtask._id));
            if (ok) toast.success("Review link copied. Send it to the client.");
            else toast.error("Could not copy the link");
          }}
          title="Copy a link the client can open to review this work"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-50"
        >
          <FiLink className="h-3.5 w-3.5" />
          Copy link
        </button>
        {CLIENT_PREVIEW_ENABLED && (
        <button
          type="button"
          onClick={onOpen}
          title={hasPreview ? "Change the preview the client sees" : "Add a preview image for the client"}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            hasPreview
              ? "border-teal-200 bg-white text-teal-700 hover:bg-teal-50"
              : "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
          }`}
        >
          <FiImage className="h-3.5 w-3.5" />
          {hasPreview ? "Preview" : "Add preview"}
        </button>
        )}
      </span>
      {canSendAgain(subtask) && sendAgainButton}
      {decision && (
        <div
          className={`basis-full rounded-lg border px-3 py-2 text-xs ${
            decision === "approved"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <p className="font-semibold">
            {decision === "approved" ? "Client approved this" : "Client asked for changes"}
            {clientReview.decidedBy ? ` · ${clientReview.decidedBy}` : ""}
            {clientReview.decidedAt
              ? ` · ${new Date(clientReview.decidedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
              : ""}
          </p>
          {clientReview.comment && (
            <p className="mt-0.5 whitespace-pre-wrap break-words">{clientReview.comment}</p>
          )}
          <p className="mt-0.5 opacity-75">
            {decision === "approved"
              ? "Use Client Approved to finish it."
              : "Use Client Rejected to send it back for rework, or send it again if it is already fixed."}
          </p>
        </div>
      )}
      </>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={isSending}
      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
    >
      <FiSend className="w-3.5 h-3.5" />
      {isSending ? "Sending..." : "Send to client"}
    </button>
  );
};

const SubtaskActionBar = ({
  subtask,
  parentTaskId,
  parentTaskFlow,
  siblingSubtasks = [],
  isAssigned,      // current user is assigned to this subtask
  isReviewer,      // current user can review (admin/reporter/manager)
  isCompany,
  isAdmin,
  isLocked = false,
  lockedReason = "",
}) => {
  const updateMutation = useUpdateSubTaskById(subtask._id, parentTaskId);
  const sendToClientMutation = useMarkSentToClient();
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const sendToClient = () =>
    sendToClientMutation.mutate(
      { itemId: subtask._id, isSubtask: true },
      {
        onSuccess: (data) => toast.success(data?.message || "Marked as sent to client"),
        onError: (error) =>
          toast.error(error?.response?.data?.message || "Failed to mark as sent to client"),
      }
    );
  const reworkMutation = useCreateReworkEvent(parentTaskId);
  const submitCampaignReport = useSubmitSubTaskCampaignReport(subtask._id);
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef(null);
  const [isReworkModalOpen, setIsReworkModalOpen] = useState(false);
  const [reworkSource, setReworkSource] = useState("internal");
  const [isWorkLinkModalOpen, setIsWorkLinkModalOpen] = useState(false);
  const [isCampaignReportModalOpen, setIsCampaignReportModalOpen] = useState(false);
  const [isCategoryFieldsModalOpen, setIsCategoryFieldsModalOpen] = useState(false);
  const [isShootModalOpen, setIsShootModalOpen] = useState(false);
  const [pendingShoot, setPendingShoot] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);

  const status = subtask.status?.toLowerCase() || "todo";

  // Check if client approval is required
  const isClientApprovalRequired =
    subtask.requiresClientApproval ||
    parentTaskFlow?.flows?.some(
      (flow) =>
        flow.taskName?.toLowerCase() === subtask.title?.toLowerCase() &&
        flow.requiresClientApproval
    );

  // Check if work link is required
  const isWorkLinkRequired =
    subtask.requiresWorkLink ||
    parentTaskFlow?.flows?.some(
      (flow) =>
        flow.taskName?.toLowerCase() === subtask.title?.toLowerCase() &&
        flow.requiresWorkLink
    );

  const isCampaignReportRequired =
    subtask.requiresCampaignReport ||
    parentTaskFlow?.flows?.some(
      (flow) =>
        flow.taskName?.toLowerCase() === subtask.title?.toLowerCase() &&
        (flow.requiresCampaignReport ||
          String(flow.taskName || "").toLowerCase() === "campaign")
    );

  const getCurrentLink = () => {
    const field = (subtask.customFields || []).find(
      (f) =>
        f.label?.toLowerCase().includes("work link") ||
        f.label?.toLowerCase().includes("google drive") ||
        f.label?.toLowerCase().includes("link")
    );
    return field?.value || "";
  };

  // ─── Timer Logic ────────────────────────────────────────────────────────
  const computeElapsed = useCallback(() => {
    const base = subtask.totalActualTime || 0; // minutes already stored
    if (status === "in-progress" && subtask.lastStartedAt) {
      const started = new Date(subtask.lastStartedAt).getTime();
      const now = Date.now();
      const sessionSeconds = Math.max(0, Math.floor((now - started) / 1000));
      return base * 60 + sessionSeconds; // convert base minutes to seconds + live session
    }
    return base * 60; // just show stored time in seconds
  }, [subtask.totalActualTime, subtask.lastStartedAt, status]);

  useEffect(() => {
    setElapsed(computeElapsed());

    if (status === "in-progress" && subtask.lastStartedAt) {
      intervalRef.current = setInterval(() => {
        setElapsed(computeElapsed());
      }, 1000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [status, subtask.lastStartedAt, subtask.totalActualTime, computeElapsed]);

  const formatTimer = (totalSeconds) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // ─── Status change helpers ──────────────────────────────────────────────
  const changeStatus = async (newStatus, extra = {}) => {
    if (isLocked && newStatus !== "paused") {
      toast.error(lockedReason || "This subtask is locked until the previous one is finished.");
      return;
    }
    try {
      await updateMutation.mutateAsync({ status: newStatus, ...extra });
    } catch (err) {
      console.error("SubtaskActionBar status change error:", err);
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const handleStart = () => changeStatus("in-progress");
  const handlePause = () => changeStatus("paused");
  const handleResume = () => changeStatus("in-progress");

  const needsCampaignReport = () => {
    if (!isCampaignReportRequired) return false;
    const lastRework = subtask.reworkHistory?.[subtask.reworkHistory.length - 1];
    const submittedAt = subtask.campaignReport?.submittedAt
      ? new Date(subtask.campaignReport.submittedAt)
      : null;
    return (
      !submittedAt ||
      Boolean(lastRework?.changedAt && submittedAt < new Date(lastRework.changedAt))
    );
  };

  const needsWorkLink = () => {
    if (!isWorkLinkRequired) return false;
    const hasLink = getCurrentLink().trim() !== "";
    // After a rework the employee has to submit a fresh link. Only entries
    // logged by a submit-for-review count: the API also logs an entry when the
    // link is saved through the link chip or the edit form, and those must not
    // satisfy the rework.
    let needsNewLink = false;
    if (subtask.reworkHistory?.length > 0) {
      const lastRework = subtask.reworkHistory[subtask.reworkHistory.length - 1];
      const lastReworkDate = lastRework?.changedAt ? new Date(lastRework.changedAt) : new Date(0);
      needsNewLink = !(subtask.workLinkHistory || []).some(
        (entry) =>
          REVIEW_SUBMISSION_STATUSES.includes(entry?.statusAtSubmission) &&
          entry?.submittedAt &&
          new Date(entry.submittedAt) > lastReworkDate
      );
    }
    return !hasLink || needsNewLink;
  };

  // Submit-for-review steps run in this order: campaign report, work link,
  // category details, then the status change. `afterStep` says which step just
  // finished so it is not asked for again.
  const continueReviewFlow = (afterStep = null) => {
    setPendingAction("on-review");
    if (!afterStep && needsCampaignReport()) {
      setIsCampaignReportModalOpen(true);
      return;
    }
    if (afterStep !== "link" && needsWorkLink()) {
      setIsWorkLinkModalOpen(true);
      return;
    }
    if (needsCategoryFieldsForReview(subtask)) {
      setIsCategoryFieldsModalOpen(true);
      return;
    }
    setPendingAction(null);
    changeStatus("on-review");
  };

  const handleSubmitForReview = () => {
    // A shoot session collects its footage link and shot tasks first
    if (isShootSessionSubtask(subtask)) {
      setPendingAction("on-review");
      setIsShootModalOpen(true);
      return;
    }
    continueReviewFlow();
  };

  // Reviewer actions
  const handleApprove = () => {
    // Always send "approved". The API completes the subtask when no client
    // step is required; otherwise it stays approved until client review.
    changeStatus("approved");
  };

  const handleReject = () => {
    setReworkSource("internal");
    setIsReworkModalOpen(true);
  };

  const handleForwardToClient = () => {
    // Send client-approved so the API can tell this apart from a skip-to-complete.
    // It then stores the subtask as completed.
    changeStatus("client-approved");
  };

  const handleClientReject = () => {
    setReworkSource("client");
    setIsReworkModalOpen(true);
  };

  const handleReworkSubmit = async (payload) => {
    try {
      await reworkMutation.mutateAsync(payload);
      toast.success("Sent back for rework");
      setIsReworkModalOpen(false);
    } catch (err) {
      console.error("Rework submit error:", err);
      toast.error(err.response?.data?.message || "Failed to send to rework");
    }
  };

  const handleWorkLinkSubmit = async (workLink) => {
    try {
      let updatedFields = [...(subtask.customFields || [])];
      const idx = updatedFields.findIndex(
        (f) =>
          f.label?.toLowerCase().includes("work link") ||
          f.label?.toLowerCase().includes("google drive") ||
          f.label?.toLowerCase().includes("link")
      );
      if (idx !== -1) {
        updatedFields[idx].value = workLink;
      } else {
        updatedFields.push({ label: "Work Link", value: workLink, type: "url" });
      }

      if (needsCategoryFieldsForReview(subtask)) {
        await updateMutation.mutateAsync({ customFields: updatedFields });
        setIsWorkLinkModalOpen(false);
        setIsCategoryFieldsModalOpen(true);
        return;
      }

      await updateMutation.mutateAsync({
        status: pendingAction || "on-review",
        customFields: updatedFields,
      });
      setIsWorkLinkModalOpen(false);
      setPendingAction(null);
      toast.success("Work link submitted & sent for review!");
    } catch (err) {
      console.error("Work link submit error:", err);
      toast.error(err.response?.data?.message || "Failed to submit work link");
    }
  };

  const handleCampaignReportSubmit = async (payload) => {
    try {
      // When a link or category details are still needed, keep the server from
      // moving the work to review so those steps are not skipped
      const moreStepsNeeded =
        Boolean(pendingAction) &&
        (needsWorkLink() || needsCategoryFieldsForReview(subtask));
      const result = await submitCampaignReport.mutateAsync(
        moreStepsNeeded ? { ...payload, deferReview: true } : payload
      );
      setIsCampaignReportModalOpen(false);
      if (moreStepsNeeded) {
        toast.success("Campaign report saved");
        continueReviewFlow("report-done");
        return;
      }
      if (pendingAction && !result?.sentToReview) {
        await changeStatus(pendingAction);
      }
      setPendingAction(null);
      toast.success(
        result?.message || "Campaign report sent to the department head for review"
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit campaign report");
    }
  };

  const sendShootForReview = (shootSubmission, extra = {}) =>
    updateMutation.mutateAsync({
      status: pendingAction || "on-review",
      shootSubmission,
      customFields: withFootageLink(subtask.customFields, shootSubmission.footageLink),
      ...extra,
    });

  const handleShootSubmit = async (shootSubmission) => {
    try {
      // The shoot form already asks for the category's fields, so no second step
      await sendShootForReview(shootSubmission);
      setIsShootModalOpen(false);
      setPendingAction(null);
      toast.success("Shoot submitted for review");
    } catch (err) {
      console.error("Shoot submit error:", err);
      toast.error(err.response?.data?.message || "Failed to submit shoot");
    }
  };

  const handleCategoryFieldsSubmit = async (categoryFieldValues) => {
    try {
      if (pendingShoot) {
        await sendShootForReview(pendingShoot, { categoryFieldValues });
        setPendingShoot(null);
      } else {
        await updateMutation.mutateAsync({
          status: pendingAction || "on-review",
          categoryFieldValues,
        });
      }
      setIsCategoryFieldsModalOpen(false);
      setPendingAction(null);
      toast.success("Details saved and sent for review");
    } catch (err) {
      console.error("Category fields submit error:", err);
      toast.error(err.response?.data?.message || "Failed to save category details");
    }
  };
  const isUpdating = updateMutation.isPending;
  const waitingForClient =
    status === "approved" && isClientApprovalRequired;
  const actionsDisabled = isUpdating || isLocked;
  const resendDue = waitingForClient && needsResend(subtask);

  // ─── Render ─────────────────────────────────────────────────────────────

  // EMPLOYEE ACTION BAR (assigned user)
  if (isAssigned && !isReviewer) {
    return (
      <>
        <div className="flex flex-col items-end gap-2 flex-shrink-0">
          {isLocked && (
            <span
              className="max-w-[220px] text-right text-[11px] font-medium text-amber-700"
              title={lockedReason}
            >
              {lockedReason || "Locked until the previous subtask is finished."}
            </span>
          )}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Timer display (always visible when there's any time logged) */}
          {(status === "in-progress" || elapsed > 0) && (
            <div
              className={`font-mono text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${
                status === "in-progress"
                  ? "bg-blue-50 text-blue-700 border-blue-200 animate-pulse"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
            >
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  status === "in-progress" ? "bg-blue-500" : "bg-gray-400"
                }`}
              />
              {formatTimer(elapsed)}
            </div>
          )}

          {/* Start button */}
          {(status === "todo" || status === "re-work") && (
            <button
              onClick={handleStart}
              disabled={actionsDisabled}
              title={isLocked ? lockedReason : undefined}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiPlay className="w-3 h-3" />
              Start
            </button>
          )}

          {/* Pause button */}
          {status === "in-progress" && (
            <button
              onClick={handlePause}
              disabled={isUpdating}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiPause className="w-3 h-3" />
              Pause
            </button>
          )}

          {/* Resume button */}
          {status === "paused" && (
            <button
              onClick={handleResume}
              disabled={actionsDisabled}
              title={isLocked ? lockedReason : undefined}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiPlay className="w-3 h-3" />
              Resume
            </button>
          )}

          {/* Submit for Review button */}
          {(status === "in-progress" || status === "paused") && (
            <button
              onClick={handleSubmitForReview}
              disabled={actionsDisabled}
              title={isLocked ? lockedReason : undefined}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-500 hover:bg-violet-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiSend className="w-3 h-3" />
              Submit for Review
            </button>
          )}

          {/* Read-only status for post-review states */}
          {["on-review", "approved", "completed", "client-approved"].includes(status) && (
            <span
              title={waitingForClient ? "Internally approved. Waiting for client review." : undefined}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                status === "on-review"
                  ? "bg-purple-50 text-purple-700 border-purple-200"
                  : waitingForClient
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : status === "approved"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-green-50 text-green-700 border-green-200"
              }`}
            >
              {status === "on-review"
                ? "📋 In Review"
                : resendDue
                ? "Ready to send again"
                : waitingForClient
                ? "Waiting for client"
                : status === "approved"
                ? "✅ Approved"
                : status === "client-approved"
                ? "🎉 Client Approved"
                : "✅ Completed"}
            </span>
          )}

          {(isAdmin || isCompany) && status === "client-approved" && (
            <button
              onClick={() => changeStatus("completed")}
              disabled={isUpdating}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiCheck className="w-3 h-3" />
              Complete
            </button>
          )}
        </div>
        </div>

        <WorkLinkModal
          isOpen={isWorkLinkModalOpen}
          onClose={() => setIsWorkLinkModalOpen(false)}
          onSubmit={handleWorkLinkSubmit}
          isLoading={isUpdating}
          initialValue={getCurrentLink()}
          history={subtask.workLinkHistory}
        />
        <CampaignReportModal
          isOpen={isCampaignReportModalOpen}
          onClose={() => setIsCampaignReportModalOpen(false)}
          onSubmit={handleCampaignReportSubmit}
          isLoading={submitCampaignReport.isPending || isUpdating}
          initialReport={subtask.campaignReport}
          projectId={subtask?.project?._id || subtask?.project}
        hasCampaign={Boolean(subtask?.campaign)}
        />
        <CategoryFieldsModal
          isOpen={isCategoryFieldsModalOpen}
          onClose={() => setIsCategoryFieldsModalOpen(false)}
          onSubmit={handleCategoryFieldsSubmit}
          isLoading={isUpdating}
          fields={getSubTaskCategoryFields(subtask)}
          categoryName={subtask.taskCategory?.name}
        />
        {isShootSessionSubtask(subtask) && (
          <ShootSubmitModal
            isOpen={isShootModalOpen}
            onClose={() => setIsShootModalOpen(false)}
            onSubmit={handleShootSubmit}
            isLoading={isUpdating}
            subtask={subtask}
            projectId={subtask.project?._id || subtask.project}
            shootTaskId={parentTaskId}
            workType={getShootWorkType(subtask)}
          />
        )}
      </>
    );
  }

  // REVIEWER ACTION BAR (admin / reporter / manager viewing on-review, approved, or client-approved)
  if (isReviewer && (status === "on-review" || status === "approved" || ((isAdmin || isCompany) && status === "client-approved"))) {
    return (
      <>
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-dashed border-gray-200">
          {/* Timer display for reviewers */}
          {elapsed > 0 && (
            <div className="font-mono text-xs px-2.5 py-1 rounded-lg bg-gray-50 text-gray-500 border border-gray-200 flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-gray-400" />
              {formatTimer(elapsed)}
            </div>
          )}

          {status === "on-review" && (
            <>
              {subtask.campaignReport?.submittedAt && (
                <button
                  onClick={() => setIsCampaignReportModalOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-indigo-50 text-indigo-600 border border-indigo-200 text-xs font-semibold rounded-lg transition-all disabled:opacity-50"
                >
                  <FiFileText className="w-3.5 h-3.5" />
                  View report
                </button>
              )}
              <button
                onClick={handleApprove}
                disabled={isUpdating}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
              >
                <FiCheck className="w-3.5 h-3.5" />
                {isClientApprovalRequired ? "Approve (Internal)" : "Approve & Complete"}
              </button>
              <button
                onClick={handleReject}
                disabled={isUpdating}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
              >
                <FiRotateCcw className="w-3.5 h-3.5" />
                Rework
              </button>
            </>
          )}

          {status === "approved" && isClientApprovalRequired && (
            <>
              <SentToClientControl
                subtask={subtask}
                isSending={sendToClientMutation.isPending}
                onSendAgain={sendToClient}
                onOpen={() => {
                  if (CLIENT_PREVIEW_ENABLED) {
                    setIsSendModalOpen(true);
                    return;
                  }
                  sendToClient();
                }}
              />
              {CLIENT_PREVIEW_ENABLED && (
              <SendToClientModal
                isOpen={isSendModalOpen}
                onClose={() => setIsSendModalOpen(false)}
                title={subtask.title}
                isSent={Boolean(subtask.sentToClientAt)}
                existingPreviewUrl={subtask.clientPreview?.url || ""}
                isSubmitting={sendToClientMutation.isPending}
                onSubmit={({ previewUrl }) => {
                  const wasSent = Boolean(subtask.sentToClientAt);
                  sendToClientMutation.mutate(
                    { itemId: subtask._id, isSubtask: true, previewUrl },
                    {
                      onSuccess: (data) => {
                        toast.success(
                          wasSent ? "Preview updated" : data?.message || "Marked as sent to client"
                        );
                        setIsSendModalOpen(false);
                      },
                      onError: (error) =>
                        toast.error(
                          error?.response?.data?.message || "Failed to mark as sent to client"
                        ),
                    }
                  );
                }}
              />
              )}
              <button
                onClick={handleForwardToClient}
                disabled={isUpdating}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
              >
                <FiChevronRight className="w-3.5 h-3.5" />
                Client Approved
              </button>
              <button
                onClick={handleClientReject}
                disabled={isUpdating}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
              >
                <FiRotateCcw className="w-3.5 h-3.5" />
                Client Rejected
              </button>
            </>
          )}

          {status === "approved" && !isClientApprovalRequired && (
            <button
              onClick={handleApprove}
              disabled={isUpdating}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiCheck className="w-3.5 h-3.5" />
              Mark Complete
            </button>
          )}

          {(isAdmin || isCompany) && status === "client-approved" && (
            <button
              onClick={() => changeStatus("completed")}
              disabled={isUpdating}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-50"
            >
              <FiCheck className="w-3.5 h-3.5" />
              Complete
            </button>
          )}
        </div>

        <ReworkReasonModal
          isOpen={isReworkModalOpen}
          onClose={() => setIsReworkModalOpen(false)}
          onSubmit={handleReworkSubmit}
          isLoading={reworkMutation.isPending}
          source={reworkSource}
          originSubTask={subtask}
          siblingSubtasks={siblingSubtasks}
          parentTaskId={parentTaskId}
        />
        <CampaignReportModal
          isOpen={isCampaignReportModalOpen}
          onClose={() => setIsCampaignReportModalOpen(false)}
          onSubmit={handleCampaignReportSubmit}
          isLoading={false}
          initialReport={subtask.campaignReport}
          readOnly
        />
      </>
    );
  }

  // READ-ONLY STATUS LABEL (non-assigned, non-reviewer)
  if (!isAssigned && !isReviewer) {
    const statusLabels = {
      todo: { label: "To Do", cls: "bg-gray-100 text-gray-600 border-gray-200" },
      "in-progress": { label: "In Progress", cls: "bg-blue-50 text-blue-600 border-blue-200" },
      paused: { label: "Paused", cls: "bg-gray-100 text-gray-600 border-gray-200" },
      "on-review": { label: "In Review", cls: "bg-purple-50 text-purple-600 border-purple-200" },
      "re-work": { label: "Rework", cls: "bg-red-50 text-red-600 border-red-200" },
      approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-600 border-emerald-200" },
      "client-approved": { label: "Client Approved", cls: "bg-indigo-50 text-indigo-600 border-indigo-200" },
      completed: { label: "Completed", cls: "bg-green-50 text-green-600 border-green-200" },
      "on-hold": { label: "On Hold", cls: "bg-yellow-50 text-yellow-600 border-yellow-200" },
    };
    const info =
      status === "approved" && isClientApprovalRequired
        ? {
            label: needsResend(subtask) ? "Ready to send again" : "Waiting for client",
            cls: "bg-amber-50 text-amber-700 border-amber-200",
          }
        : statusLabels[status] || statusLabels["todo"];
    return (
      <span
        title={
          status === "approved" && isClientApprovalRequired
            ? "Internally approved. Waiting for client review."
            : undefined
        }
        className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${info.cls}`}
      >
        {info.label}
      </span>
    );
  }

  // Fallback: admin who is also assigned — show both employee bar + keep dropdown elsewhere
  // This case is handled by SubtasksSection passing isReviewer=true when applicable
  return null;
};

export default SubtaskActionBar;
