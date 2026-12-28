import React, { useState } from "react";
import PrimaryButton from "../../shared/buttons/primaryButton";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import StatusButton from "../../shared/StatusUpadate";
import Modal from "../../shared/modal";
import WorkLinkModal from "../../shared/workLinkModal";
import CampaignReportModal from "../../shared/campaignReportModal";
import AddSubTask from "../addSubTask";
import {
  useCreateSubTask,
  useGetSubTasksByParentTask,
  useDeleteSubTask,
  useUpdateSubTaskById,
  useUpdateTaskById,
  useIsDepartmentHead,
  useMoveTask,
  useMoveTaskToMonth,
} from "../../../api/hooks";
import { useSubmitTaskCampaignReport } from "../../../api/campaignDetails";
import { useRealtimeSubtaskSync } from "../../../hooks/useRealtimeSubtaskSync";
import RecurringTaskInfo from "./RecurringTaskInfo";
import TaskDescription from "./TaskDescription";
import SubtasksSection from "./SubtasksSection";
import TaskAttachments from "./TaskAttachments";
import ActivityTimeline from "./ActivityTimeline";
import ClientTrail from "./ClientTrail";
import TaskWebsiteBlog from "../../../features/website/taskBlog/TaskWebsiteBlog";
import MoveTaskModal from "../MoveTaskModal";
import { CommentsButton, useTaskCommentsPanel } from "../../../features/taskComments";
import { FiActivity, FiClock, FiTarget, FiFlag, FiLink, FiFileText, FiExternalLink } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { isTeamQuestion } from "../../../features/projectTeam/teamQuestion";
import { useNavigate } from "react-router-dom";

const TaskDetails = ({ taskDetails, setShowModalTask, teams, computedProgress }) => {
  const { isCompany, user, companyId } = useAuth();
  const { hasPermission } = usePermissions();
  const effectiveCompanyId = companyId || user?.company;
  const { isDepartmentHead, departments } = useIsDepartmentHead(
    effectiveCompanyId,
    !!user
  );
  const [showSubTaskModal, setShowSubTaskModal] = useState(false);
  const [editingSubTask, setEditingSubTask] = useState(null);
  const [isReworkHistoryOpen, setIsReworkHistoryOpen] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [isWorkLinkModalOpen, setIsWorkLinkModalOpen] = useState(false);
  const [isCampaignReportModalOpen, setIsCampaignReportModalOpen] = useState(false);
  const [isMoveTaskModalOpen, setIsMoveTaskModalOpen] = useState(false);
  const isAdmin = user?.role === "company-admin";
  const navigate = useNavigate();
  const comments = useTaskCommentsPanel(taskDetails);

  const updateTaskMutation = useUpdateTaskById(taskDetails?._id);
  const submitCampaignReport = useSubmitTaskCampaignReport(taskDetails?._id);
  
  const { mutateAsync: moveTaskMutation, isPending: isMovingTask } = 
    useMoveTask(taskDetails?._id, (data) => {
      setIsMoveTaskModalOpen(false);
      if (data?.overQuota) {
        toast(data.message, { icon: "⚠️" });
      } else {
        toast.success(data?.message || "Task moved successfully");
      }
      const newProjectId = data?.task?.project?._id || data?.task?.project;
      if (newProjectId) {
        navigate(`/projects/${newProjectId}/${taskDetails._id}`);
      }
    });

  const { mutateAsync: moveTaskToMonthMutation, isPending: isMovingMonth } =
    useMoveTaskToMonth(taskDetails?._id, (data) => {
      setIsMoveTaskModalOpen(false);
      if (data?.overQuota) {
        toast(data.message, { icon: "⚠️" });
      } else {
        toast.success(data?.message || "Task moved to the new month");
      }
    });

  const isWorkLinkRequired = (task) => {
    return task?.requiresWorkLink ||
      task?.taskFlow?.flows?.some(flow => flow.requiresWorkLink);
  };

  const isCampaignReportRequired = (task) => {
    return (
      task?.requiresCampaignReport ||
      task?.taskFlow?.flows?.some(
        (flow) =>
          flow.requiresCampaignReport ||
          String(flow.taskName || "").toLowerCase() === "campaign"
      )
    );
  };

  const getCurrentLink = (task) => {
    if (!task || !isWorkLinkRequired(task)) return "";
    const field = (task.customFields || []).find(f =>
      f.label?.toLowerCase().includes("work link") ||
      f.label?.toLowerCase().includes("google drive") ||
      f.label?.toLowerCase().includes("link")
    );
    return field?.value || "";
  };

  const handleWorkLinkSubmit = async (workLink) => {
    try {
      let updatedFields = [...(taskDetails.customFields || [])];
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

      await updateTaskMutation.mutateAsync({
        customFields: updatedFields,
      });

      setIsWorkLinkModalOpen(false);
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
      toast.success(
        result?.message || "Campaign report sent to the department head for review"
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to submit campaign report");
    }
  };

  const handleMoveTaskSubmit = async (moveData) => {
    try {
      await moveTaskMutation(moveData);
    } catch (error) {
      if (isTeamQuestion(error)) return; // they chose to go back to the form
      toast.error(error?.message || "Failed to move task");
    }
  };

  const handleMoveTaskToMonthSubmit = async (moveData) => {
    try {
      await moveTaskToMonthMutation(moveData);
    } catch (error) {
      toast.error(error?.message || "Failed to move task");
    }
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

  const formatTime = (minutes) => {
    if (!minutes) return "0m";
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const headedEmployeeIds = React.useMemo(() => {
    const ids = new Set();
    (departments || []).forEach((dept) => {
      (dept.employees || []).forEach((employee) => {
        if (employee?._id) ids.add(String(employee._id));
      });
    });
    return ids;
  }, [departments]);

  const isAssignedToAssignees = (assignedTo = []) =>
    assignedTo.some((assignedUser) =>
      headedEmployeeIds.has(String(assignedUser._id || assignedUser))
    );

  const isCampaignWork = Boolean(
    taskDetails?.campaign ||
      taskDetails?.requiresCampaignReport ||
      taskDetails?.taskGroup === "campaign"
  );

  const isDepartmentReviewer =
    isDepartmentHead && isCampaignWork && isAssignedToAssignees(taskDetails?.assignedTo);

  // Check if current user is assigned to this task
  const isAssignedToTask = taskDetails?.assignedTo?.some(
    (assignedUser) => assignedUser._id === user?._id
  );

  // Check if current user is the creator of this task
  const isCreatorOfTask = (taskDetails?.createdBy?._id || taskDetails?.createdBy) === user?._id;

  // Check permissions for task editing
  const canEditTask =
    isCompany || hasPermission("tasks", "edit") || isCreatorOfTask;

  // Check permissions for task status change
  const canChangeStatus =
    isCompany ||
    hasPermission("tasks", "changeStatus") ||
    isDepartmentReviewer ||
    (taskDetails?.project?.reporters?.some(r => (r._id || r) === user?._id) || (taskDetails?.project?.manager?._id || taskDetails?.project?.manager) === user?._id);

  // Check permissions for subtask management
  const canManageSubtasks = isCompany || isAdmin || hasPermission("tasks", "create") || isCreatorOfTask || (taskDetails?.project?.reporters?.some(r => (r._id || r) === user?._id) || (taskDetails?.project?.manager?._id || taskDetails?.project?.manager) === user?._id);

  // Check permissions for moving task
  const canMoveTask = 
    canEditTask && 
    (isCompany || isAdmin || taskDetails?.project?.reporters?.some(r => (r._id || r) === user?._id) || (taskDetails?.project?.manager?._id || taskDetails?.project?.manager) === user?._id);

  // Fetch subtasks for this task
  const { data: subTasks = [], isLoading: subTasksLoading } =
    useGetSubTasksByParentTask(taskDetails?._id);
  useRealtimeSubtaskSync(taskDetails?._id);

  // Filter subtasks based on user role and permissions
  const visibleSubTasks = React.useMemo(() => {
    const isReporter = taskDetails?.project?.reporters?.some(r => (r._id || r) === user?._id);
    const isManager = (taskDetails?.project?.manager?._id || taskDetails?.project?.manager) === user?._id;
    const isProjectReviewer = isReporter || isManager;

    if (isCompany || isAdmin || hasPermission("tasks", "view") || isAssignedToTask || isProjectReviewer || isDepartmentHead) {
      if (isDepartmentHead && !isCompany && !isAdmin && !hasPermission("tasks", "view") && !isAssignedToTask && !isProjectReviewer) {
        return subTasks.filter((subTask) =>
          subTask.assignedTo?.some((assigned) =>
            headedEmployeeIds.has(String(assigned._id || assigned))
          ) ||
          subTask.assignedTo?.some((assigned) => (assigned._id || assigned) === user?._id)
        );
      }
      return subTasks;
    }
    // For regular users not assigned to the parent task, only show subtasks assigned to them
    return subTasks.filter(subTask =>
      subTask.assignedTo?.some(assigned => (assigned._id || assigned) === user?._id)
    );
  }, [subTasks, isCompany, isAdmin, hasPermission, isAssignedToTask, user?._id, taskDetails?.project, isDepartmentHead, headedEmployeeIds]);



  // Create subtask mutation
  const createSubTaskMutation = useCreateSubTask(taskDetails?._id);

  // Update subtask mutation
  const updateSubTaskMutation = useUpdateSubTaskById(
    editingSubTask?._id,
    taskDetails?._id
  );

  // Delete subtask mutation
  const deleteSubTaskMutation = useDeleteSubTask(taskDetails?._id);

  const handleSubTaskSubmit = async (subTaskData) => {
    try {
      if (editingSubTask) {
        // Update existing subtask
        await updateSubTaskMutation.mutateAsync(subTaskData);
      } else {
        // Create new subtask
        const finalSubTaskData = {
          ...subTaskData,
          parentTaskId: taskDetails._id,
        };
        await createSubTaskMutation.mutateAsync(finalSubTaskData);
      }
      handleCloseSubTaskModal();
    } catch (error) {
      console.error("Error saving subtask:", error);
      if (!isTeamQuestion(error)) toast.error(error?.message || "Could not save the subtask");
      throw error; // the form keeps what was typed
    }
  };

  const handleDeleteSubTask = async (subTaskId) => {
    if (window.confirm("Are you sure you want to delete this subtask?")) {
      try {
        await deleteSubTaskMutation.mutateAsync(subTaskId);
      } catch (error) {
        console.error("Error deleting subtask:", error);
      }
    }
  };

  const handleEditSubTask = (subTask) => {
    setEditingSubTask(subTask);
    setShowSubTaskModal(true);
  };

  const handleCloseSubTaskModal = () => {
    setShowSubTaskModal(false);
    setEditingSubTask(null);
  };

  const handleAddSubTask = () => {
    setEditingSubTask(null);
    setShowSubTaskModal(true);
  };

  const totalTimeTaken = React.useMemo(() => {
    const parentTime = taskDetails?.totalActualTime || 0;
    const subTasksTime = subTasks.reduce((sum, st) => sum + (st.totalActualTime || 0), 0);
    return parentTime + subTasksTime;
  }, [taskDetails?.totalActualTime, subTasks]);

  return (
    <>
      <div className="col-span-1 md:col-span-3 overflow-y-auto md:mr-3 flex flex-col">
        <div className={`flexBetween ${canEditTask && canManageSubtasks ? "mb-2" : ""}`}>
          {
            canEditTask && canManageSubtasks && (
              <h4 className="text-lg font-medium hidden md:block">Task Details</h4>
            )
          }
          <div className="flex gap-2 ml-auto md:ml-0">
            <CommentsButton
              summary={comments.summary}
              active={comments.isOpen}
              onClick={() => comments.openPanel("all")}
            />
            {canManageSubtasks && (
              <PrimaryButton
                className={"bg-[#3F8CFF] text-white"}
                title="Add Subtask"
                onclick={handleAddSubTask}
              />
            )}
            {canMoveTask && (
              <button
                onClick={() => setIsMoveTaskModalOpen(true)}
                className="px-4 py-2 text-[13px] font-bold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl shadow-sm transition-colors flex items-center gap-2"
              >
                <FiExternalLink className="w-4 h-4 text-gray-500" />
                Move Task
              </button>
            )}
            {canEditTask && (
              <PrimaryButton
                className={"bg-white "}
                icon={"/icons/edit.svg"}
                onclick={() => setShowModalTask(true)}
              />
            )}
          </div>
        </div>
        <div className="flex flex-col md:h-full bg-white md:overflow-hidden rounded-3xl p-3 md:p-6 pb-4">
          <div className="flex flex-col md:overflow-y-auto md:h-full gap-y-1 custom-scrollbar">

            <div className="flex flex-col gap-2.5 mb-5">
              {/* Row 1: ID & All Flag Indicators (Full Width) */}
              <div className="flex flex-wrap items-center gap-2.5 w-full">
                <span className="text-[11px] text-[#91929E] font-bold uppercase tracking-wider bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                  #{taskDetails?._id?.slice(0, 8)}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 font-medium">
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 cursor-pointer transition-all duration-200 ${taskDetails?.reworkCount > 0
                      ? "bg-red-50 text-red-600 border-red-100 hover:bg-red-100"
                      : "bg-gray-50 text-gray-400 border-gray-100 hover:bg-gray-100"
                      }`}
                    onClick={() => setIsReworkHistoryOpen(true)}
                    title={taskDetails?.reworkCount > 0 ? "Click to view rework history" : "No rework history"}
                  >
                    <svg
                      className="w-2.5 h-2.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2.5}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    <span className="hidden md:inline">Rework: {taskDetails?.reworkCount || 0}</span>
                  </span>
                  <span
                    className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 cursor-pointer transition-all duration-200 bg-blue-50 text-blue-600 border-blue-100 hover:bg-blue-100"
                    onClick={() => setIsTimelineOpen(true)}
                    title="View task activity timeline"
                  >
                    <FiActivity className="w-2.5 h-2.5" />
                    <span className="hidden md:inline">Timeline</span>
                  </span>
                  {totalTimeTaken > 0 && (
                    <span
                      className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 bg-orange-50 text-orange-600 border-orange-100"
                      title={`Total actual time spent: ${formatTime(totalTimeTaken)}`}
                    >
                      <FiClock className="w-2.5 h-2.5" />
                      <span className="hidden md:inline">Time Taken: {formatTime(totalTimeTaken)}</span>
                    </span>
                  )}
                  {taskDetails?.performance > 0 && (
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 ${taskDetails.performance >= 100
                        ? "bg-green-50 text-green-600 border-green-100"
                        : taskDetails.performance >= 70
                          ? "bg-yellow-50 text-yellow-600 border-yellow-100"
                          : "bg-red-50 text-red-600 border-red-100"
                        }`}
                      title={`Performance: ${taskDetails.performance}% (Estimate vs Actual)`}
                    >
                      <FiTarget className="w-2.5 h-2.5" />
                      <span className="hidden md:inline">Perf: {taskDetails.performance}%</span>
                    </span>
                  )}

                  {taskDetails?.priority && (
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 ${taskDetails.priority.toLowerCase() === "high" || taskDetails.priority.toLowerCase() === "urgent"
                        ? "bg-rose-50 text-rose-600 border-rose-100"
                        : taskDetails.priority.toLowerCase() === "medium"
                          ? "bg-amber-50 text-amber-600 border-amber-100"
                          : "bg-emerald-50 text-emerald-600 border-emerald-100"
                        }`}
                      title={`Priority: ${taskDetails.priority}`}
                    >
                      <FiFlag className="w-2.5 h-2.5" />
                      <span className="hidden md:inline">{taskDetails.priority}</span>
                    </span>
                  )}
                  {(taskDetails?.requiresClientApproval ||
                    taskDetails?.taskFlow?.flows?.some(
                      (flow) => flow.requiresClientApproval
                    )) && (
                      <span
                        className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 bg-purple-50 text-purple-600 border-purple-100 "
                        title="This task requires final client approval"
                      >
                        <svg
                          className="w-3 h-3"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M2.166 4.9L9.03 9.08a2.42 2.42 0 002.344 0l6.863-4.18A2.5 2.5 0 0015.632 1H4.768a2.502 2.502 0 00-2.602 3.9zM18 7.042l-6.203 3.782a4.59 4.59 0 01-4.744 0L1 7.042V14.5a2.5 2.5 0 002.5 2.5h13a2.5 2.5 0 002.5-2.5V7.042z"
                          />
                        </svg>
                        <span className="hidden md:inline">Approval Required</span>
                      </span>
                    )}
                  {isWorkLinkRequired(taskDetails) && (
                    <button
                      onClick={() => setIsWorkLinkModalOpen(true)}
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 transition-all duration-200 ${getCurrentLink(taskDetails)
                          ? "bg-green-50 text-green-600 border-green-200 hover:bg-green-100"
                          : "bg-orange-50 text-orange-600 border-orange-200 hover:bg-orange-100"
                        }`}
                      title={
                        getCurrentLink(taskDetails)
                          ? "Work link provided. Click to edit/remove."
                          : "Work link is required for this task. Click to add."
                      }
                    >
                      <FiLink className="w-3 h-3" />
                      <span className="hidden md:inline">{getCurrentLink(taskDetails) ? "Work Link Attached" : "Link Required"}</span>
                    </button>
                  )}
                  {isCampaignReportRequired(taskDetails) && (
                    <button
                      onClick={() => setIsCampaignReportModalOpen(true)}
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md border flex items-center gap-1 transition-all duration-200 ${
                        taskDetails?.campaignReport?.submittedAt
                          ? "bg-green-50 text-green-600 border-green-200 hover:bg-green-100"
                          : "bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100"
                      }`}
                      title="Post campaign report as completion proof"
                    >
                      <FiFileText className="w-3 h-3" />
                      <span className="hidden md:inline">{taskDetails?.campaignReport?.submittedAt ? "Report Posted" : "Report Required"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Title & Status Action */}
              <div className="flexBetween items-center gap-4">
                <h4 className="text-xl font-bold text-gray-800">{taskDetails?.title}</h4>
                <StatusButton
                  taskDetails={taskDetails}
                  disabled={!canChangeStatus}
                  showAllOptions={isCompany || hasPermission("tasks", "edit") || hasPermission("tasks", "changeStatus") || isCreatorOfTask || isDepartmentReviewer || (taskDetails?.project?.reporters?.some(r => (r._id || r) === user?._id) || (taskDetails?.project?.manager?._id || taskDetails?.project?.manager) === user?._id)}
                />
              </div>
            </div>

            <RecurringTaskInfo taskDetails={taskDetails} />
            <TaskDescription taskDetails={taskDetails} subTasks={visibleSubTasks} />
            <ClientTrail item={taskDetails} />
            <TaskWebsiteBlog taskDetails={taskDetails} />

            <SubtasksSection
              subTasks={visibleSubTasks}
              subTasksLoading={subTasksLoading}
              user={user}
              isCompany={isCompany}
              taskDetails={taskDetails}
              onEditSubTask={handleEditSubTask}
              onDeleteSubTask={handleDeleteSubTask}
              isAdmin={isAdmin}
              canManageSubtasks={canManageSubtasks}
              canEditTask={canEditTask}
              headedEmployeeIds={headedEmployeeIds}
              isDepartmentHead={isDepartmentHead}
              commentCounts={comments.summary?.bySubTask}
              onOpenComments={comments.openPanel}
            />

            <TaskAttachments taskDetails={taskDetails} />
          </div>
        </div>
      </div>

      {/* Add Subtask Modal */}
      <AddSubTask
        isOpen={showSubTaskModal}
        isAssignee={isAssignedToTask && !canEditTask && !canManageSubtasks}
        setShowSubTaskModal={handleCloseSubTaskModal}
        teams={teams}
        onSubmit={handleSubTaskSubmit}
        parentTaskId={taskDetails?._id}
        isLoading={
          editingSubTask
            ? updateSubTaskMutation.isLoading
            : createSubTaskMutation.isLoading
        }
        isEdit={!!editingSubTask}
        initialValues={
          editingSubTask
            ? {
                ...editingSubTask,
                taskCategory:
                  editingSubTask.taskCategory?._id ||
                  editingSubTask.taskCategory ||
                  "",
              }
            : {
                startDate: taskDetails?.startDate,
                dueDate: taskDetails?.dueDate,
                priority: taskDetails?.priority,
                taskCategory:
                  taskDetails?.taskCategory?._id ||
                  taskDetails?.taskCategory ||
                  "",
              }
        }
        projectData={taskDetails.project}
        parentCategory={taskDetails?.taskCategory}
        parentDueDate={taskDetails?.dueDate}
      />

      {/* Rework History Modal */}
      <Modal
        isOpen={isReworkHistoryOpen}
        onClose={() => setIsReworkHistoryOpen(false)}
        title={`Task Rework History (${taskDetails?.reworkCount || 0})`}
      >
        {taskDetails?.reworkHistory && taskDetails.reworkHistory.length > 0 ? (
          <div className="space-y-4 overflow-y-auto pr-2 custom-scrollbar" style={{ maxHeight: "500px" }}>
            {[...taskDetails.reworkHistory].slice().reverse().map((entry, index) => (
              <div key={index} className="pb-4 border-b border-gray-100 last:border-b-0 last:pb-0">
                <div className="flex items-start gap-3 mb-2">
                  <div className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                  <div className="text-gray-800 leading-relaxed font-medium w-full">
                    {entry?.reason || "No reason provided"}
                    {entry?.voiceNoteUrl && (
                      <div className="mt-3 bg-gray-50 p-2 rounded-xl border border-gray-100 max-w-xs">
                        <audio src={entry.voiceNoteUrl} controls className="h-8 w-full" />
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5 text-xs text-gray-500 ml-5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-400">Previous Status:</span>
                    <span className="px-2 py-0.5 bg-gray-50 text-gray-600 rounded-md border border-gray-200 capitalize">
                      {entry?.previousStatus || "N/A"}
                    </span>
                  </div>
                  {entry?.changedBy && (
                    <div className="flex items-center gap-1">
                      <span className="text-gray-400">Sent back by:</span>
                      <span className="text-gray-700 font-semibold">
                        {entry.changedBy?.firstName} {entry.changedBy?.lastName}
                      </span>
                    </div>
                  )}
                  {entry?.changedAt && (
                    <div className="flex items-center gap-1">
                      <span className="text-gray-400">Date:</span>
                      <span className="text-gray-700">{formatDate(entry.changedAt)}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10">
            <div className="bg-gray-50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-gray-500 text-sm">No rework history found.</p>
          </div>
        )}
      </Modal>

      {/* Activity Timeline Modal */}
      <Modal
        isOpen={isTimelineOpen}
        onClose={() => setIsTimelineOpen(false)}
        title="Task Activity Timeline"
        size="lg"
      >
        <div className="max-h-[70vh] overflow-y-auto px-1 custom-scrollbar">
          <ActivityTimeline activities={taskDetails?.activityLog} />
        </div>
      </Modal>

      <WorkLinkModal
        isOpen={isWorkLinkModalOpen}
        onClose={() => setIsWorkLinkModalOpen(false)}
        onSubmit={handleWorkLinkSubmit}
        isLoading={updateTaskMutation.isLoading}
        initialValue={getCurrentLink(taskDetails)}
      />
      <CampaignReportModal
        isOpen={isCampaignReportModalOpen}
        onClose={() => setIsCampaignReportModalOpen(false)}
        onSubmit={handleCampaignReportSubmit}
        isLoading={submitCampaignReport.isPending}
        initialReport={taskDetails?.campaignReport}
        projectId={taskDetails?.project?._id || taskDetails?.project}
        hasCampaign={Boolean(taskDetails?.campaign)}
        campaignMetrics={
          typeof taskDetails?.campaign === "object" ? taskDetails.campaign : null
        }
      />
      {comments.panel}
      {canMoveTask && (
        <MoveTaskModal
          isOpen={isMoveTaskModalOpen}
          onClose={() => setIsMoveTaskModalOpen(false)}
          taskDetails={taskDetails}
          onMove={handleMoveTaskSubmit}
          onMoveMonth={handleMoveTaskToMonthSubmit}
          isLoading={isMovingTask || isMovingMonth}
        />
      )}
    </>
  );
};

export default TaskDetails;
