import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import SubTaskStatusButton from "../subTaskStatus";
import SubtaskActionBar from "./SubtaskActionBar";
import ClientPreviewButton from "./ClientPreviewButton";
import { CLIENT_PREVIEW_ENABLED } from "../../../constants/clientPreview";
import ShootSubmissionSummary from "./ShootSubmissionSummary";
import SubTaskAttachments from "../../shared/SubTaskAttachments";
import Modal from "../../shared/modal";
import WorkLinkModal from "../../shared/workLinkModal";
import CampaignReportModal from "../../shared/campaignReportModal";
import ActivityTimeline from "./ActivityTimeline";
import { SubtaskCommentButton } from "../../../features/taskComments";
import ClientTrail from "./ClientTrail";
import ReworkAttachmentList from "./ReworkAttachmentList";
import { FiActivity, FiClock, FiEdit3, FiLink, FiFileText } from "react-icons/fi";
import { usePermissions } from "../../../hooks/usePermissions";
import { useUpdateSubTaskById } from "../../../api/hooks";
import { useSubmitSubTaskCampaignReport } from "../../../api/campaignDetails";
import { toast } from "react-hot-toast";
import LinkPreview from "../../shared/LinkPreview";
import { getDueDateColor } from "../../../utils/workingDayUtils";
import { getFilledCategoryFieldValues } from "../../../utils/categoryFields";
import CategoryFieldValue from "../../shared/CategoryFieldValue";
import RescheduleBadge from "../dateChangeReasonModal/RescheduleBadge";

// Generate Google Drive embed URL for preview if possible
const getDriveEmbedUrl = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('drive.google.com')) {
      // /file/d/FILE_ID/ pattern
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch) {
        return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
      }
      // /open?id=FILE_ID or /uc?id=FILE_ID
      const idParam = parsed.searchParams.get('id');
      if (idParam) {
        return `https://drive.google.com/file/d/${idParam}/preview`;
      }
    }
  } catch (e) {
    // ignore malformed URLs
  }
  return null;
};

const renderContent = (content) => {
  if (!content) return "";
  const decoded = content
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  const isHtml = /<[a-z/][\s\S]*?>/i.test(decoded);
  if (isHtml) {
    return <div className="rich-text-content" dangerouslySetInnerHTML={{ __html: decoded }} />;
  }
  return <div className="whitespace-pre-wrap">{content}</div>;
};

const SubtasksSection = ({
  subTasks,
  subTasksLoading,
  user,
  isCompany,
  taskDetails,
  onEditSubTask,
  onDeleteSubTask,
  isAdmin,
  canManageSubtasks,
  canEditTask,
  headedEmployeeIds,
  isDepartmentHead,
  commentCounts,
  onOpenComments,
}) => {
  const { hasPermission } = usePermissions();
  // ?subtask=<id> (from Client Review, points ledger ...): scroll to that
  // subtask once the list has loaded and flash it so it is easy to spot.
  const [searchParams, setSearchParams] = useSearchParams();
  const targetSubtaskId = searchParams.get("subtask");
  const [highlightedId, setHighlightedId] = useState(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [reworkModalOpen, setReworkModalOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [historySubTask, setHistorySubTask] = useState(null);
  const [reworkSubTask, setReworkSubTask] = useState(null);
  const [timelineSubTask, setTimelineSubTask] = useState(null);
  const [workLinkSubTask, setWorkLinkSubTask] = useState(null);
  const [isWorkLinkModalOpen, setIsWorkLinkModalOpen] = useState(false);
  const [reportSubTask, setReportSubTask] = useState(null);
  const [isCampaignReportModalOpen, setIsCampaignReportModalOpen] = useState(false);

  // Status-agnostic update for work link
  const updateSubTaskMutation = useUpdateSubTaskById(workLinkSubTask?._id, taskDetails?._id);
  const submitCampaignReport = useSubmitSubTaskCampaignReport(reportSubTask?._id);

  const isWorkLinkRequired = (subtask) => {
    return subtask?.requiresWorkLink ||
      taskDetails?.taskFlow?.flows?.some(flow =>
        flow.taskName?.toLowerCase() === subtask.title?.toLowerCase() && flow.requiresWorkLink
      );
  };

  const needsClientApproval = (subtask) =>
    Boolean(
      subtask?.requiresClientApproval ||
        taskDetails?.taskFlow?.flows?.some(
          (flow) =>
            flow.taskName?.toLowerCase() === subtask.title?.toLowerCase() &&
            flow.requiresClientApproval
        )
    );

  const isCampaignReportRequired = (subtask) => {
    return (
      subtask?.requiresCampaignReport ||
      taskDetails?.taskFlow?.flows?.some(
        (flow) =>
          flow.taskName?.toLowerCase() === subtask.title?.toLowerCase() &&
          (flow.requiresCampaignReport ||
            String(flow.taskName || "").toLowerCase() === "campaign")
      )
    );
  };

  const getCurrentLink = (subtask) => {
    if (!subtask || !isWorkLinkRequired(subtask)) return "";
    const field = (subtask.customFields || []).find(f =>
      f.label?.toLowerCase().includes("work link") ||
      f.label?.toLowerCase().includes("google drive") ||
      f.label?.toLowerCase().includes("link")
    );
    return field?.value || "";
  };

  const handleWorkLinkSubmit = async (workLink) => {
    try {
      let updatedFields = [...(workLinkSubTask.customFields || [])];
      const linkFieldIndex = updatedFields.findIndex(f =>
        f.label?.toLowerCase().includes("work link") ||
        f.label?.toLowerCase().includes("google drive") ||
        f.label?.toLowerCase().includes("link")
      );

      if (linkFieldIndex !== -1) {
        updatedFields[linkFieldIndex].value = workLink;
      } else {
        updatedFields.push({ label: "Work Link", value: workLink, type: "url" });
      }

      await updateSubTaskMutation.mutateAsync({
        customFields: updatedFields,
      });

      setIsWorkLinkModalOpen(false);
      setWorkLinkSubTask(null);
      toast.success("Work link updated successfully!");
    } catch (error) {
      console.error("Error updating work link:", error);
      toast.error("Failed to update work link");
    }
  };

  const handleCampaignReportSubmit = async (payload) => {
    try {
      const result = await submitCampaignReport.mutateAsync(payload);
      setIsCampaignReportModalOpen(false);
      setReportSubTask(null);
      toast.success(
        result?.message || "Campaign report sent to the department head for review"
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to submit campaign report");
    }
  };

  // Check if user can delete subtasks (company admin or has tasks delete permission)
  const canDeleteSubtasks = isCompany || isAdmin || hasPermission("tasks", "delete");

  const isReporter = taskDetails?.project?.reporters?.some(r => (r._id || r) === user?._id);
  const isManager = (taskDetails?.project?.manager?._id || taskDetails?.project?.manager) === user?._id;
  const isProjectReviewer = isReporter || isManager;
  const teamIds = headedEmployeeIds instanceof Set ? headedEmployeeIds : new Set(headedEmployeeIds || []);
  const isHeadOfAssignees = (assignedTo = []) =>
    Boolean(isDepartmentHead) &&
    assignedTo.some((assignedUser) =>
      teamIds.has(String(assignedUser._id || assignedUser))
    );
  const isCampaignSubtask = (subtask) =>
    Boolean(
      subtask?.campaign ||
        subtask?.requiresCampaignReport ||
        taskDetails?.campaign ||
        taskDetails?.requiresCampaignReport ||
        taskDetails?.taskGroup === "campaign"
    );
  const isDepartmentReviewerFor = (subtask) =>
    isCampaignSubtask(subtask) && isHeadOfAssignees(subtask?.assignedTo);

  const formatTime = (minutes) => {
    if (!minutes) return "0m";
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const formatDate = (date) => {
    if (!date) return "N/A";
    try {
      return new Date(date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "N/A";
    }
  };



  const targetFound = Boolean(
    targetSubtaskId && subTasks.some((subtask) => subtask._id === targetSubtaskId)
  );
  useEffect(() => {
    if (!targetFound) return undefined;
    // Wait a frame so the row (and the page layout around it) is painted.
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(`subtask-${targetSubtaskId}`);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedId(targetSubtaskId);
      // Drop the param so a later refresh / back does not jump again.
      const next = new URLSearchParams(searchParams);
      next.delete("subtask");
      setSearchParams(next, { replace: true });
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetFound, targetSubtaskId]);

  // Fade the highlight out (separate effect: removing the param above re-runs
  // the scroll effect, which must not cancel this timer).
  useEffect(() => {
    if (!highlightedId) return undefined;
    const timer = setTimeout(() => setHighlightedId(null), 3000);
    return () => clearTimeout(timer);
  }, [highlightedId]);

  // Check if subtask has additional content to show
  const hasAdditionalContent = (subtask) => {
    return (
      subtask.description ||
      subtask.copyOfDescription ||
      subtask.ideas ||
      (subtask.publishUrls && Object.keys(subtask.publishUrls).length > 0)
    );
  };

  // Toggle expanded state for a subtask
  const toggleSubTaskExpanded = (subtaskId) => {
    // Deprecated for now as content is shown by default
  };

  // Determine if subtask should be visible to current user
  const getSubTaskVisibility = (subtask) => {
    // Everyone who can open the task sees all its subtasks. Ones they are not
    // assigned to and cannot review render read-only (see the action bar and
    // attachment props below). The API already limits what each user receives.
    return true;
  };

  // Get subtask styling classes based on assignment and admin status
  const getSubTaskClasses = (subtask) => {
    const isAssignedToSubTask = subtask.assignedTo?.some(
      (assignedUser) => (assignedUser._id || assignedUser) === user?._id
    );

    const isLocked = subtask.isLocked && !isCompany && !isAdmin;

    if (isLocked) {
      return "bg-gray-100/40 border-gray-200 opacity-60 grayscale-[0.2] cursor-not-allowed";
    }

    if (isAssignedToSubTask) {
      return "bg-blue-50/50 border-2 border-blue-100 shadow-sm hover:shadow-md hover:border-blue-300";
    }
    return "bg-gray-50 hover:bg-gray-100";
  };

  return (
    <div className="mt-6">
      <div className="flexBetween items-center mb-3">
        <h5 className="text-sm font-medium text-[#91929E] uppercase">
          Subtasks ({subTasks.length})
        </h5>
        {subTasksLoading && (
          <div className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#2155A3]"></div>
            <span className="text-xs text-gray-500">Loading...</span>
          </div>
        )}
      </div>

      {subTasks.length > 0 ? (
        <div className="space-y-3">
          {subTasks.filter(getSubTaskVisibility).map((subtask) => {
            // Check if current user is assigned to this subtask
            const isAssignedToSubTask = subtask.assignedTo?.some(
              (assignedUser) => (assignedUser._id || assignedUser) === user?._id
            );

            const isLocked = subtask.isLocked && !isCompany && !isAdmin;
            const waitingForClient =
              subtask.status === "approved" && needsClientApproval(subtask);
            const showApprovalNeeded =
              needsClientApproval(subtask) &&
              !waitingForClient &&
              !["client-approved", "completed"].includes(subtask.status);

            return (
              <div
                key={subtask._id}
                id={`subtask-${subtask._id}`}
                className={`rounded-2xl p-4 relative group transition-all duration-200 scroll-mt-24 ${getSubTaskClasses(
                  subtask
                )} ${
                  highlightedId === subtask._id
                    ? "ring-2 ring-blue-500 ring-offset-2 shadow-lg"
                    : ""
                }`}
              >
                <div className="flex flex-col gap-2.5 mb-3">
                  {/* Title & status first so the card isn't a wall of chips */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                    <h6 className={`font-semibold text-sm flex items-center gap-2 ${isLocked ? 'text-gray-400' : 'text-gray-800'}`}>
                      {isLocked && (
                        <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                        </svg>
                      )}
                      {subtask.title}
                      {subtask.taskCategory?.name && (
                        <span
                          className="hidden md:inline-flex px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] font-bold border border-indigo-100 rounded-full"
                          title="Performance category for this subtask"
                        >
                          {subtask.taskCategory.name}
                          {subtask.taskCategory.points != null
                            ? ` · ${subtask.taskCategory.points} pts`
                            : ""}
                        </span>
                      )}
                    </h6>
                    {isLocked && subtask.lockedReason && (
                      <p className="text-[11px] font-medium text-amber-700 mt-1">
                        {subtask.lockedReason}
                      </p>
                    )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => {
                          setTimelineSubTask(subtask);
                          setTimelineModalOpen(true);
                        }}
                        className="p-1.5 text-blue-500 rounded-lg hover:bg-blue-50 transition-colors"
                        title="View subtask activity timeline"
                      >
                        <FiActivity className="w-4 h-4" />
                      </button>

                      {onOpenComments && (
                        <SubtaskCommentButton
                          counts={commentCounts?.[subtask._id]}
                          onClick={() => onOpenComments(subtask._id)}
                        />
                      )}

                      {/* Finished work: let reviewers add the image the client sees on their portal */}
                      {CLIENT_PREVIEW_ENABLED && ["completed", "client-approved"].includes(subtask.status) &&
                        (isCompany || isAdmin || isProjectReviewer || hasPermission("tasks", "changeStatus") || isDepartmentReviewerFor(subtask)) && (
                          <ClientPreviewButton subtask={subtask} />
                        )}

                      {/* Permission-gated status controls */}
                      {(() => {
                        const userIsReviewer = isCompany || isAdmin || isProjectReviewer || hasPermission("tasks", "changeStatus") || isDepartmentReviewerFor(subtask);
                        // Admin/reviewer who is NOT the assigned employee → show dropdown as before
                        if (userIsReviewer && !isAssignedToSubTask) {
                          return (
                            <SubTaskStatusButton
                              subTask={subtask}
                              parentTaskId={taskDetails?._id}
                              parentTaskFlow={taskDetails?.taskFlow}
                              siblingSubtasks={subTasks}
                              showAllOptions={true}
                              canEdit={true}
                              canEditTask={canEditTask || isProjectReviewer}
                              isAdmin={isAdmin}
                            />
                          );
                        }
                        // Admin/reviewer who IS also assigned → show dropdown (they have both powers)
                        if (userIsReviewer && isAssignedToSubTask) {
                          return (
                            <SubtaskActionBar
                              subtask={subtask}
                              parentTaskId={taskDetails?._id}
                              parentTaskFlow={taskDetails?.taskFlow}
                              siblingSubtasks={subTasks}
                              isAssigned={true}
                              isReviewer={false}
                              isCompany={isCompany}
                              isAdmin={isAdmin}
                              isLocked={isLocked}
                              lockedReason={subtask.lockedReason}
                            />
                          );
                        }
                        // Assigned employee (not reviewer) → action bar
                        if (isAssignedToSubTask) {
                          return (
                            <SubtaskActionBar
                              subtask={subtask}
                              parentTaskId={taskDetails?._id}
                              parentTaskFlow={taskDetails?.taskFlow}
                              siblingSubtasks={subTasks}
                              isAssigned={true}
                              isReviewer={false}
                              isCompany={isCompany}
                              isAdmin={isAdmin}
                              isLocked={isLocked}
                              lockedReason={subtask.lockedReason}
                            />
                          );
                        }
                        // Not assigned, not reviewer → read-only label
                        return (
                          <SubtaskActionBar
                            subtask={subtask}
                            parentTaskId={taskDetails?._id}
                            parentTaskFlow={taskDetails?.taskFlow}
                            siblingSubtasks={subTasks}
                            isAssigned={false}
                            isReviewer={false}
                            isCompany={isCompany}
                            isAdmin={isAdmin}
                            isLocked={isLocked}
                            lockedReason={subtask.lockedReason}
                          />
                        );
                      })()}

                      {(canEditTask || isAdmin) && (
                        <button
                          onClick={() => onEditSubTask(subtask)}
                          className="text-gray-400 hover:text-blue-600 p-1"
                          title="Edit subtask"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </button>
                      )}
                      {canDeleteSubtasks && (
                        <button
                          onClick={() => onDeleteSubTask(subtask._id)}
                          className="text-gray-400 hover:text-red-600 p-1"
                          title="Delete subtask"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {subtask.copyOfDescription &&
                      !String(subtask.title || "")
                        .toLowerCase()
                        .includes("content") && (
                      <div
                        className="flex items-center gap-1 px-1.5 py-0.5 bg-orange-50 text-orange-600 border border-orange-100 rounded-md text-[9px] font-bold uppercase"
                        title="Has Content Description"
                      >
                        <FiEdit3 className="w-2.5 h-2.5" />
                        Content
                      </div>
                    )}
                    {subtask.ideas && (
                      <div
                        className="flex items-center gap-1 px-1.5 py-0.5 bg-yellow-50 text-yellow-600 border border-yellow-100 rounded-md text-[9px] font-bold uppercase"
                        title="Has Ideas"
                      >
                        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm-1 3a1 1 0 012 0v2a1 1 0 11-2 0V5zM9 9a1 1 0 000 2v3a1 1 0 102 0v-3a1 1 0 00-2 0z" />
                        </svg>
                        Ideas
                      </div>
                    )}
                    {subtask.publishUrls && Object.keys(subtask.publishUrls).length > 0 && (
                      <div
                        className="flex items-center gap-1 px-1.5 py-0.5 bg-green-50 text-green-600 border border-green-100 rounded-md text-[9px] font-bold uppercase"
                        title={`${Object.keys(subtask.publishUrls).length} Publish URLs`}
                      >
                        <FiLink className="w-2.5 h-2.5" />
                        URLs ({Object.keys(subtask.publishUrls).length})
                      </div>
                    )}
                    {subtask?.totalActualTime > 0 && (
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md border flex items-center gap-1 bg-orange-50 text-orange-600 border-orange-100"
                        title={`Total actual time spent: ${formatTime(subtask.totalActualTime)}`}
                      >
                        <FiClock className="w-2.5 h-2.5" />
                        {formatTime(subtask.totalActualTime)}
                      </span>
                    )}
                    {showApprovalNeeded && (
                      <span
                        className="px-1.5 py-0.5 bg-purple-50 text-purple-600 text-[10px] font-semibold rounded-md border border-purple-100"
                        title="Client approval is required for this subtask"
                      >
                        Needs client
                      </span>
                    )}
                    {isWorkLinkRequired(subtask) && !(isAssignedToSubTask || canManageSubtasks || isCompany || isAdmin || isProjectReviewer || isDepartmentReviewerFor(subtask)) ? (
                      getCurrentLink(subtask) ? (
                        <a
                          href={getCurrentLink(subtask)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md flex items-center gap-1 border bg-green-50 text-green-600 border-green-200 hover:bg-green-100 transition-colors"
                          title="Open work link"
                        >
                          <FiLink className="w-2.5 h-2.5" />
                          Link
                        </a>
                      ) : null
                    ) : isWorkLinkRequired(subtask) && (
                      <button
                        onClick={() => {
                          setWorkLinkSubTask(subtask);
                          setIsWorkLinkModalOpen(true);
                        }}
                        className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md flex items-center gap-1 border transition-colors ${getCurrentLink(subtask)
                            ? "bg-green-50 text-green-600 border-green-200 hover:bg-green-100"
                            : "bg-orange-50 text-orange-600 border-orange-200 hover:bg-orange-100"}`}
                        title={getCurrentLink(subtask) ? "Work link provided. Click to edit." : "Work link is mandatory for this subtask. Click to add."}
                      >
                        <FiLink className="w-2.5 h-2.5" />
                        {getCurrentLink(subtask) ? "Link" : "Link needed"}
                      </button>
                    )}
                    {isCampaignReportRequired(subtask) && (
                      <button
                        onClick={() => {
                          setReportSubTask(subtask);
                          setIsCampaignReportModalOpen(true);
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-full flex items-center gap-1 border transition-colors ${
                          subtask.campaignReport?.submittedAt
                            ? "bg-green-50 text-green-600 border-green-200 hover:bg-green-100"
                            : "bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100"
                        }`}
                        title="Post campaign report as completion proof"
                      >
                        <FiFileText className="w-2.5 h-2.5" />
                        {subtask.campaignReport?.submittedAt ? "Report Posted" : "Report Required"}
                      </button>
                    )}

                    {/* Priority & Rework (Moved to Row 1) */}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase transition-colors ${subtask.priority === "High"
                        ? "bg-red-100 text-red-800 border border-red-200"
                        : subtask.priority === "Medium"
                          ? "bg-yellow-100 text-yellow-800 border border-yellow-200"
                          : "bg-green-100 text-green-800 border border-green-200"
                        }`}
                    >
                      {subtask.priority}
                    </span>

                    {subtask.reworkCount > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 bg-red-50 text-red-600 border-red-100 cursor-pointer hover:bg-red-100"
                      title={`This subtask has been sent to rework ${subtask.reworkCount} times`}
                      onClick={() => {
                        setReworkSubTask(subtask);
                        setReworkModalOpen(true);
                      }}
                    >
                      <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      {subtask.reworkCount}
                    </span>
                    )}

                    {subtask.pendingReasons && subtask.pendingReasons.length > 0 && (
                      <span
                        className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold border border-amber-200 rounded-full flex items-center gap-1"
                        title="Reason submitted for uncompleted task during checkout"
                      >
                        <svg className="w-2.5 h-2.5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Reason Added
                      </span>
                    )}
                  </div>

                </div>
                {/* Basic description (always shown) */}
                {subtask.description && (
                  <div className="text-sm text-gray-600 mb-2">
                    {renderContent(subtask.description)}
                  </div>
                )}

                {/* Checkout Pending Reasons */}
                {subtask.pendingReasons && subtask.pendingReasons.length > 0 && (
                  <div className="mt-2 mb-3 bg-amber-50/70 border border-amber-200/60 rounded-xl p-3">
                    <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block mb-2 flex items-center gap-1">
                      <svg className="w-3.5 h-3.5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      Incomplete Task Reason ({subtask.pendingReasons.length})
                    </span>
                    <div className="space-y-2">
                      {[...subtask.pendingReasons].reverse().map((r, idx) => (
                        <div key={r._id || idx} className="text-xs text-amber-900 bg-white/50 p-2 rounded-lg border border-amber-100/60 flex flex-col gap-1">
                          <span className="font-medium text-amber-800 leading-relaxed">
                            {r.reason}
                          </span>
                          <span className="text-[9px] text-amber-600 font-semibold flex items-center gap-2">
                            <span>Submitted on: {new Date(r.date || r.createdAt).toLocaleDateString()}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Inline Rework History */}
                {subtask.reworkHistory && subtask.reworkHistory.length > 0 && (
                  <div className="mt-2 mb-3 bg-red-50/20 border-l-2 border-red-400 p-2.5 rounded-r-xl">
                    <span className="text-[9px] font-bold text-red-500 uppercase tracking-wider block mb-1.5">
                      Rework History ({subtask.reworkHistory.length})
                    </span>
                    <div className="space-y-2">
                      {[...subtask.reworkHistory].reverse().map((entry, idx) => (
                        <div key={entry._id || idx} className="text-xs">
                          <div className="text-gray-700 font-medium leading-relaxed w-full">
                            {entry?.reason || "No reason provided"}
                            {entry?.voiceNoteUrl && (
                              <div className="mt-2 bg-white/50 p-1.5 rounded-lg border border-red-200/50 max-w-xs">
                                <audio src={entry.voiceNoteUrl} controls className="h-6 w-full" />
                              </div>
                            )}
                            <ReworkAttachmentList items={entry?.attachments} />
                          </div>
                          <p className="text-[9px] text-gray-400 mt-0.5">
                            Sent back by {entry.changedBy?.firstName || ""} {entry.changedBy?.lastName || ""} on {new Date(entry.changedAt).toLocaleDateString()}{entry.previousStatus ? ` (from ${entry.previousStatus})` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}


                <ClientTrail item={subtask} />

                {/* Values captured for the category's configured fields */}
                {(() => {
                  const categoryFields = getFilledCategoryFieldValues(subtask);
                  if (categoryFields.length === 0) return null;
                  return (
                    <div className="mb-3 rounded-xl border border-blue-100 bg-blue-50/30 p-3 space-y-2.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-blue-500 block">
                        {subtask.taskCategory?.name || "Category"} details
                      </span>
                      {categoryFields.map((field) => {
                        return (
                          <div key={field.key}>
                            <span className="text-[10px] font-bold uppercase text-gray-400 block mb-0.5">
                              {field.label}
                            </span>
                            <CategoryFieldValue field={field} />
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Subtask Custom Fields */}
                {subtask.customFields && subtask.customFields.filter(f => {
                  if (!f.value || f.value.trim() === "") return false;
                  // If it's a work link related field, only show it if requiresWorkLink is true
                  const isWorkLinkField = f.label?.toLowerCase().includes("work link") ||
                    f.label?.toLowerCase().includes("google drive") ||
                    f.label?.toLowerCase().includes("link");
                  if (isWorkLinkField) return isWorkLinkRequired(subtask);
                  return true;
                }).length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {subtask.customFields.filter(f => {
                        if (!f.value || f.value.trim() === "") return false;
                        const isWorkLinkField = f.label?.toLowerCase().includes("work link") ||
                          f.label?.toLowerCase().includes("google drive") ||
                          f.label?.toLowerCase().includes("link");
                        if (isWorkLinkField) return isWorkLinkRequired(subtask);
                        return true;
                      }).map((field, idx) => (
                        <div key={idx} className={`bg-white/60 border border-gray-100 rounded-lg p-4 shadow-sm ${field.label.toLowerCase().includes("url") || field.value?.toString().trim().startsWith("http") ? "w-full" : ""}`}>
                          <span className="text-[10px] font-bold text-gray-400 uppercase block mb-1">{field.label}</span>
                          {field.label.toLowerCase().includes("url") || field.value?.toString().trim().startsWith("http") ? (
                            <div className="flex flex-col gap-2">
                              <a
                                href={field.value.trim().startsWith("http") ? field.value.trim() : `https://${field.value.trim()}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 text-sm font-medium hover:underline flex items-center gap-2 truncate max-w-full"
                              >
                                {field.value}
                                <FiLink className="w-2.5 h-2.5" />
                              </a>
                              {(() => {
                                const embedUrl = getDriveEmbedUrl(field.value.trim());
                                return embedUrl ? (
                                  <iframe
                                    src={embedUrl}
                                    width="100%"
                                    height="400"
                                    allow="autoplay"
                                    className="border border-gray-200 rounded-xl mt-3 min-w-full shadow-sm"
                                  />
                                ) : (
                                  <div className="mt-3">
                                    <LinkPreview url={field.value.trim()} />
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-700 font-medium">{field.value}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}


                <div className="flex justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-1">
                    <span>Assigned to:</span>
                    {subtask.assignedTo?.length > 0 ? (
                      <div className="flex items-center gap-1">
                        <div className="flex -space-x-1">
                          {subtask.assignedTo.slice(0, 2).map((user, index) => (
                            <div
                              key={user._id || index}
                              className="w-4 h-4 overflow-hidden rounded-full border border-white"
                              title={user.firstName}
                            >
                              <img
                                src={user?.profileImage}
                                alt={user?.firstName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                        <span>
                          {subtask.assignedTo
                            .slice(0, 2)
                            .map((user) => user.firstName)
                            .join(", ")}
                          {subtask.assignedTo.length > 2 &&
                            ` +${subtask.assignedTo.length - 2} more`}
                        </span>
                      </div>
                    ) : (
                      <span>Unassigned</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={getDueDateColor(subtask.dueDate, subtask.status)}>
                      Due:{" "}
                      {subtask.dueDate
                        ? new Date(subtask.dueDate).toLocaleDateString()
                        : "No date"}
                    </span>
                    {subtask?.rescheduleCount > 0 && (
                      <span className="text-[11px] font-semibold text-red-600">
                        Rescheduled: +{subtask.rescheduleCount}
                      </span>
                    )}
                    {(subtask?.dueDateHistory?.length > 0 || subtask?.reworkHistory?.length > 0) && (
                      <div className="flex items-center gap-1">
                        {subtask?.dueDateHistory?.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setHistorySubTask(subtask);
                              setHistoryModalOpen(true);
                            }}
                            className="text-blue-600 hover:text-blue-800 transition-colors p-0.5"
                            title="View due date change history"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </button>
                        )}
                        {subtask?.reworkHistory?.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setReworkSubTask(subtask);
                              setReworkModalOpen(true);
                            }}
                            className="text-red-600 hover:text-red-800 transition-colors p-0.5 flex items-center gap-1"
                            title={`View rework history (${subtask.reworkCount})`}
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                            <span className="text-[10px] font-bold">
                              {subtask.reworkCount}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <SubTaskAttachments
                  subTask={subtask}
                  parentTaskId={taskDetails?._id}
                  canEdit={canManageSubtasks || isAssignedToSubTask}
                  projectData={taskDetails?.project}
                  isCompany={isCompany}
                  isAdmin={isAdmin}
                />

                <ShootSubmissionSummary subtask={subtask} parentTaskId={taskDetails?._id} />

                {/* Reviewer Action Bar — shown below the subtask card for reviewers */}
                {(isCompany || isAdmin || isProjectReviewer || hasPermission("tasks", "changeStatus") || isDepartmentReviewerFor(subtask)) &&
                  (subtask.status === "on-review" ||
                    subtask.status === "approved" ||
                    ((isCompany || isAdmin) && subtask.status === "client-approved")) && (
                  <SubtaskActionBar
                    key={`${subtask._id}-${subtask.status}`}
                    subtask={subtask}
                    parentTaskId={taskDetails?._id}
                    parentTaskFlow={taskDetails?.taskFlow}
                    siblingSubtasks={subTasks}
                    isAssigned={false}
                    isReviewer={true}
                    isCompany={isCompany}
                    isAdmin={isAdmin}
                    isLocked={isLocked}
                    lockedReason={subtask.lockedReason}
                  />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <svg
            className="mx-auto h-12 w-12 text-gray-400 mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            />
          </svg>
          <p className="text-sm">No subtasks yet</p>
          <p className="text-xs mt-1">
            Click "Add Subtask" to create the first one
          </p>
        </div>
      )}

      {/* Due Date History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => {
          setHistoryModalOpen(false);
          setHistorySubTask(null);
        }}
        title={
          historySubTask
            ? `Due Date Change History (${historySubTask.dueDateHistory?.length || 0
            })`
            : "Due Date Change History"
        }
      >
        {historySubTask?.dueDateHistory &&
          historySubTask.dueDateHistory.length > 0 ? (
          <div
            className="space-y-4 overflow-y-auto pr-2 custom-scrollbar"
            style={{ maxHeight: "500px" }}
          >
            {[...historySubTask.dueDateHistory]
              .slice()
              .reverse()
              .map((change, index) => (
                <div
                  key={index}
                  className="pb-4 border-b border-gray-200 last:border-b-0 last:pb-0"
                >
                  <RescheduleBadge change={change} />
                  <div className="text-gray-800 mb-2 leading-relaxed font-medium">
                    {change?.reason || "No reason provided"}
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-600">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">From:</span>
                      <span className="text-gray-800">
                        {change?.oldDate ? formatDate(change.oldDate) : "N/A"}
                      </span>
                      <span className="text-gray-400">→</span>
                      <span className="text-gray-800 font-medium">
                        {change?.newDate ? formatDate(change.newDate) : "N/A"}
                      </span>
                    </div>
                    {change?.changedBy && (
                      <div>
                        Changed by:{" "}
                        <span className="text-gray-800 font-medium">
                          {change.changedBy?.firstName || ""}{" "}
                          {change.changedBy?.lastName || ""}
                        </span>
                      </div>
                    )}
                    {change?.changedAt && (
                      <div>
                        On:{" "}
                        <span className="text-gray-800 font-medium">
                          {formatDate(change.changedAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-gray-500 text-sm text-center py-4">
            No due date changes recorded.
          </div>
        )}
      </Modal>

      {/* Rework History Modal */}
      <Modal
        isOpen={reworkModalOpen}
        onClose={() => {
          setReworkModalOpen(false);
          setReworkSubTask(null);
        }}
        title={
          reworkSubTask
            ? `Rework History (${reworkSubTask.reworkCount || 0})`
            : "Rework History"
        }
      >
        {reworkSubTask?.reworkHistory && reworkSubTask.reworkHistory.length > 0 ? (
          <div
            className="space-y-4 overflow-y-auto pr-2 custom-scrollbar"
            style={{ maxHeight: "500px" }}
          >
            {[...reworkSubTask.reworkHistory]
              .slice()
              .reverse()
              .map((entry, index) => (
                <div
                  key={index}
                  className="pb-4 border-b border-gray-200 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-start gap-2 mb-2">
                    <span className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-red-500"></span>
                    <div className="text-gray-800 leading-relaxed font-medium w-full">
                      {entry?.reason || "No reason provided"}
                      {entry?.voiceNoteUrl && (
                        <div className="mt-3 bg-gray-50 p-2 rounded-xl border border-gray-100 max-w-xs">
                          <audio src={entry.voiceNoteUrl} controls className="h-8 w-full" />
                        </div>
                      )}
                      <ReworkAttachmentList items={entry?.attachments} />
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-600 ml-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Previous Status:</span>
                      <span className="px-1.5 py-0.5 bg-gray-100 text-gray-700 rounded capitalize">
                        {entry?.previousStatus || "N/A"}
                      </span>
                    </div>
                    {entry?.changedBy && (
                      <div>
                        Sent back by:{" "}
                        <span className="text-gray-800 font-medium">
                          {entry.changedBy?.firstName || ""}{" "}
                          {entry.changedBy?.lastName || ""}
                        </span>
                      </div>
                    )}
                    {entry?.changedAt && (
                      <div>
                        On:{" "}
                        <span className="text-gray-800 font-medium">
                          {formatDate(entry.changedAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-gray-500 text-sm text-center py-4">
            No rework history available.
          </div>
        )}
      </Modal>

      {/* Subtask Activity Timeline Modal */}
      <Modal
        isOpen={timelineModalOpen}
        onClose={() => {
          setTimelineModalOpen(false);
          setTimelineSubTask(null);
        }}
        title={`Subtask Activity: ${timelineSubTask?.title || ""}`}
        maxWidth="sm:max-w-4xl"
      >
        {/* The modal itself scrolls, so the day headers stay pinned while reading */}
        <ActivityTimeline
          activities={timelineSubTask?.activityLog}
          subTask={timelineSubTask}
        />
      </Modal>

      <WorkLinkModal
        isOpen={isWorkLinkModalOpen}
        onClose={() => {
          setIsWorkLinkModalOpen(false);
          setWorkLinkSubTask(null);
        }}
        onSubmit={handleWorkLinkSubmit}
        isLoading={updateSubTaskMutation.isLoading}
        initialValue={getCurrentLink(workLinkSubTask)}
        history={workLinkSubTask?.workLinkHistory}
      />
      <CampaignReportModal
        isOpen={isCampaignReportModalOpen}
        onClose={() => {
          setIsCampaignReportModalOpen(false);
          setReportSubTask(null);
        }}
        onSubmit={handleCampaignReportSubmit}
        isLoading={submitCampaignReport.isPending}
        initialReport={reportSubTask?.campaignReport}
        projectId={reportSubTask?.project?._id || reportSubTask?.project}
        hasCampaign={Boolean(reportSubTask?.campaign)}
        readOnly={
          Boolean(reportSubTask) &&
          isDepartmentReviewerFor(reportSubTask) &&
          !reportSubTask.assignedTo?.some(
            (assignedUser) => (assignedUser._id || assignedUser) === user?._id
          )
        }
      />
    </div>
  );
};

export default SubtasksSection;
