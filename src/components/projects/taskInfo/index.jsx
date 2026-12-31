import React, { useState } from "react";
import { IoArrowUpOutline } from "react-icons/io5";
import Progress from "../../shared/progress";
import PrimaryButton from "../../shared/buttons/primaryButton";
import {
  useGetTaskTimeLogs,
  useDeleteTask,
  useUpdateTaskById,
} from "../../../api/hooks";
import TimeTrackingCard from "./TimeTrackingCard";
import ComplexityField from "../../../features/kpi/ComplexityField";
import { toast } from "react-hot-toast";
import Modal from "../../shared/modal";
import { formatDate, getMonthKey, formatMonthKeyShort } from "../../../lib/dateUtils";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import { assetPath } from "../../../utils/assetPath";
import { getDueDateColor } from "../../../utils/workingDayUtils";
import RescheduleBadge from "../dateChangeReasonModal/RescheduleBadge";
import "./taskInfo.css";

const TaskUserAvatar = ({ user, size = "w-8 h-8", fontSize = "text-[10px]" }) => {
  const [imgError, setImgError] = useState(false);

  const initial = user?.firstName?.slice(0, 1) || user?.name?.slice(0, 1) || "?";

  if (!user?.profileImage || imgError) {
    return (
      <div
        className={`${size} rounded-full flexCenter ${fontSize} bg-black uppercase text-white font-semibold`}
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={user.profileImage}
      alt={user.firstName || user.name}
      className={`${size} w-full h-full object-cover rounded-full`}
      onError={() => setImgError(true)}
    />
  );
};

const personName = (person) =>
  [person?.firstName || person?.name, person?.lastName].filter(Boolean).join(" ") || "Unnamed";

const TaskInfo = ({ taskDetails, onTaskDeleted, computedProgress, teams = [], subTasks = [] }) => {
  const { user, isCompany } = useAuth();
  const { hasPermission } = usePermissions();
  const isEmployee = user?.role === "employee";
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [showDueDateHistoryModal, setShowDueDateHistoryModal] = useState(false);
  const [isAssigneeModalOpen, setIsAssigneeModalOpen] = useState(false);
  const [pickedAssignees, setPickedAssignees] = useState([]);
  const [assigneeSearch, setAssigneeSearch] = useState("");

  // Same rule as the Kanban cards: flag a task whose due date is outside the month it is filed under.
  const dueMonthKey = getMonthKey(taskDetails?.dueDate);
  const taskMonthKey = taskDetails?.taskMonth;
  const outsideMonthLabel =
    taskMonthKey && dueMonthKey && dueMonthKey !== taskMonthKey
      ? `Due ${formatMonthKeyShort(dueMonthKey)} · ${dueMonthKey > taskMonthKey ? "after" : "before"} task month`
      : null;
  const navigate = useNavigate();
  // Time is worked out from the subtasks' own timers. The key changes whenever a
  // subtask's status, time or rework count does, so the card refreshes with them.
  const subTaskVersion = (subTasks || [])
    .map((st) => `${st._id}:${st.status}:${st.totalActualTime || 0}:${st.reworkCount || 0}`)
    .join("|");
  const {
    data: timeLogData,
    isLoading,
    error,
  } = useGetTaskTimeLogs(taskDetails?._id, subTaskVersion);
  const deleteTask = useDeleteTask(taskDetails?.project, onTaskDeleted);
  const updateTask = useUpdateTaskById(taskDetails?._id, () => setIsAssigneeModalOpen(false));

  // Permission checks
  const canDeleteTask = isCompany || hasPermission("tasks", "delete");
  const canEditTask = isCompany || hasPermission("tasks", "edit");
  const openAssigneeModal = () => {
    setPickedAssignees((taskDetails?.assignedTo || []).map((person) => String(person._id || person)));
    setAssigneeSearch("");
    setIsAssigneeModalOpen(true);
  };

  const togglePickedAssignee = (id) =>
    setPickedAssignees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );

  const handleSaveAssignees = () => {
    updateTask.mutate(
      { assignedTo: pickedAssignees },
      {
        onSuccess: () => toast.success("Assignees updated"),
        onError: (error) =>
          toast.error(error?.response?.data?.message || "Failed to update assignees"),
      }
    );
  };

  // Everyone who can be picked: the team, plus current assignees who are no longer on it
  const assigneeChoices = [
    ...teams,
    ...(taskDetails?.assignedTo || []).filter(
      (person) => !teams.some((member) => String(member._id) === String(person._id))
    ),
  ].filter((person) =>
    personName(person).toLowerCase().includes(assigneeSearch.trim().toLowerCase())
  );

  const handleDeleteTask = () => {
    deleteTask.mutate(taskDetails._id, {
      onSuccess: () => {
        setIsDeleteModalOpen(false);
        navigate("/projects");
      },
    });
  };

  return (
    <div
      className="col-span-1 bg-white rounded-3xl px-2 overflow-y-auto justify-between py-3 md:py-5 flex flex-col"
    >
      <div>
        <div className="gap-y-3 flex flex-col mx-3">
          <h4 className="font-medium">Task Info</h4>
          <div className="flex flex-col gap-y-2">
            {taskDetails?.creator && (
              <>
                <span className="text-sm text-[#91929E]">Created By</span>
                <div className="flexStart gap-x-3">
                  <div className="rounded-full w-10 bg-gray-300 h-10 overflow-hidden">
                    <TaskUserAvatar
                      user={taskDetails.creator}
                      size="w-6 h-6"
                      fontSize="text-[8px]"
                    />
                  </div>
                  {/* <span>{taskDetails?.creator?.name}</span> */}
                </div>
              </>
            )}
          </div>
          <div className="flex flex-col gap-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#91929E]">Assigned</span>
              {canEditTask && (
                <button
                  type="button"
                  onClick={openAssigneeModal}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Change
                </button>
              )}
            </div>
            {taskDetails?.assignedTo?.length > 0 ? (
              <div className="flex -space-x-2">
                {taskDetails.assignedTo.slice(0, 4).map((user, index) => (
                  <div
                    key={user._id || index}
                    className="w-8 h-8 rounded-full overflow-hidden border-2 border-white relative z-10 hover:z-20 transition-all duration-200 hover:scale-110"
                    title={`${user?.firstName} ${user?.lastName || ""}`}
                    style={{ zIndex: taskDetails.assignedTo.length - index }}
                  >
                    <TaskUserAvatar user={user} />
                  </div>
                ))}
                {taskDetails.assignedTo.length > 4 && (
                  <div
                    className="w-8 h-8 rounded-full border-2 border-white bg-gray-200 text-xs flexCenter font-medium text-gray-600 relative z-10 hover:z-20 transition-all duration-200 hover:scale-110"
                    title={`+${taskDetails.assignedTo.length - 4
                      } more: ${taskDetails.assignedTo
                        .slice(4)
                        .map((user) => user.firstName)
                        .join(", ")}`}
                  >
                    +{taskDetails.assignedTo.length - 4}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex">
                <div className="w-8 h-8 rounded-full bg-gray-200 flexCenter border-2 border-white">
                  <span className="text-xs text-gray-500">?</span>
                </div>
                <span className="text-gray-500 text-sm ml-2 self-center">
                  Unassigned
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-y-2">
            <span className="text-sm text-[#91929E]">Priority</span>
            <div className="flexStart gap-x-1 text-[#FFBD21]">
              <IoArrowUpOutline className="text-xl" />
              <span className="text-sm">{taskDetails?.priority}</span>
            </div>
          </div>
          <ComplexityField taskId={taskDetails?._id} />
        </div>

        <div className="rounded-2xl mt-5 p-4 bg-[#F4F9FD] flex flex-col">
          <h4 className="font-medium">Subtask Completion</h4>
          <div className="flexStart gap-x-3 my-3">
            <Progress size={33} strokeWidth={2} currentValue={computedProgress || 0} />
            <div className="flex flex-col">
              <span className="text-sm font-medium">
                {computedProgress || 0}% Completed
              </span>
              <span className="text-xs text-[#91929E]">
                Based on subtasks status
              </span>
            </div>
          </div>
        </div>

        <TimeTrackingCard
          data={timeLogData?.data}
          isLoading={isLoading}
          error={error}
          estimateHours={taskDetails?.timeEstimate}
        />
        <div className="gap-y-3 mt-1 flex flex-col mx-3">
          {taskMonthKey && (
            <div className="flex flex-col gap-y-1">
              <span className="text-sm text-[#91929E]">Task Month</span>
              <span className="text-sm font-semibold text-gray-800">
                {formatMonthKeyShort(taskMonthKey)}
              </span>
              {outsideMonthLabel && (
                <span
                  className="inline-flex w-fit items-center rounded-full bg-fuchsia-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
                  title={`Belongs to ${formatMonthKeyShort(taskMonthKey)}, but due ${formatDate(taskDetails?.dueDate)}`}
                >
                  {outsideMonthLabel}
                </span>
              )}
            </div>
          )}
          <div className="flex flex-col gap-y-1">
            <span className="text-sm text-[#91929E]">Dead Line</span>
            <div className="flex flex-col gap-y-1">
              {/* Current Due Date with click to view history */}
              <div className="relative inline-block">
                <span
                  className={`text-sm ${getDueDateColor(taskDetails?.dueDate, taskDetails?.status)} ${taskDetails?.dueDateHistory &&
                    taskDetails.dueDateHistory.length > 0
                    ? "cursor-pointer hover:text-blue-600 transition-colors underline decoration-dotted"
                    : ""
                    }`}
                  onClick={() => {
                    if (
                      taskDetails?.dueDateHistory &&
                      taskDetails.dueDateHistory.length > 0
                    ) {
                      setShowDueDateHistoryModal(true);
                    }
                  }}
                >
                  {formatDate(taskDetails?.dueDate)}
                </span>
              </div>
              {taskDetails?.rescheduleCount > 0 && (
                <span className="text-xs font-semibold text-red-600">
                  Rescheduled: +{taskDetails.rescheduleCount}
                </span>
              )}
              {/* Original Due Date (if different from current) */}
              {taskDetails?.originalDueDate &&
                taskDetails.originalDueDate !== taskDetails?.dueDate && (
                  <div className="flex flex-col gap-y-0.5">
                    <span className="text-xs text-[#91929E]">
                      Original: {formatDate(taskDetails.originalDueDate)}
                    </span>
                    {taskDetails?.dueDateHistory &&
                      taskDetails.dueDateHistory.length > 0 && (
                        <span className="text-xs text-[#91929E]">
                          Changed {taskDetails.dueDateHistory.length}{" "}
                          {taskDetails.dueDateHistory.length === 1
                            ? "time"
                            : "times"}
                        </span>
                      )}
                  </div>
                )}
            </div>
          </div>
        </div>
      </div>
      <div className="hidden md:flex flexStart px-3 gap-x-2">
        <img src={assetPath("icons/calender2.svg")} alt="" className="w-4" />
        <span className="text-sm text-[#7D8592]">
          Created {formatDate(taskDetails?.createdAt)}
        </span>
      </div>
      <div className="mt-4 px-3">
        {canDeleteTask && (
          <PrimaryButton
            title="Remove Task"
            className="w-full text-white bg-red-400 hover:bg-red-500 cursor-pointer mt-4 text-sm"
            onclick={() => setIsDeleteModalOpen(true)}
          />
        )}
      </div>
      <Modal
        isOpen={isAssigneeModalOpen}
        onClose={() => setIsAssigneeModalOpen(false)}
        title="Change assignees"
      >
        <div className="flex flex-col gap-4">
          <input
            type="text"
            value={assigneeSearch}
            onChange={(e) => setAssigneeSearch(e.target.value)}
            placeholder="Search..."
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {assigneeChoices.length === 0 ? (
              <p className="py-3 text-center text-sm text-gray-400">No people found</p>
            ) : (
              assigneeChoices.map((person) => {
                const id = String(person._id);
                return (
                  <label
                    key={id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={pickedAssignees.includes(id)}
                      onChange={() => togglePickedAssignee(id)}
                      className="h-4 w-4 rounded text-blue-600"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-gray-800">
                      {personName(person)}
                    </span>
                    {person.position && (
                      <span className="shrink-0 text-xs text-gray-400">{person.position}</span>
                    )}
                  </label>
                );
              })
            )}
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAssigneeModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAssignees}
              disabled={updateTask.isPending}
              className="h-10 rounded-xl bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {updateTask.isPending ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Task"
      >
        <div className="flex flex-col gap-6">
          <p className="text-gray-700">
            Are you sure you want to delete this task? This action cannot be
            undone.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => setIsDeleteModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors duration-200"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteTask}
              disabled={deleteTask.isLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
            >
              {deleteTask.isLoading ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Due Date History Modal */}
      <Modal
        isOpen={showDueDateHistoryModal}
        onClose={() => setShowDueDateHistoryModal(false)}
        title={`Due Date Change History (${taskDetails?.dueDateHistory?.length || 0
          })`}
      >
        <div className="flex flex-col gap-4">
          {taskDetails?.dueDateHistory &&
            taskDetails.dueDateHistory.length > 0 ? (
            <div
              className="space-y-4 overflow-y-auto pr-2 custom-scrollbar"
              style={{ maxHeight: "500px" }}
            >
              {/* Reverse the array to show most recent first */}
              {[...taskDetails.dueDateHistory]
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
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-gray-600 text-xs">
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
                        <div className="text-gray-600 text-xs">
                          Changed by:{" "}
                          <span className="text-gray-800 font-medium">
                            {change.changedBy?.firstName || ""}{" "}
                            {change.changedBy?.lastName || ""}
                          </span>
                        </div>
                      )}
                      {change?.changedAt && (
                        <div className="text-gray-600 text-xs">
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
          <div className="flex justify-end pt-2 border-t border-gray-200">
            <button
              onClick={() => setShowDueDateHistoryModal(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors duration-200"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default TaskInfo;
