import React, { useState, useRef, useEffect } from "react";
import { IoIosArrowDown } from "react-icons/io";
import { useUpdateTaskById, useCreateReworkEvent, useGetSubTasksByParentTask } from "../../../api/hooks";
import { useAuth } from "../../../hooks/useAuth";
import ReworkReasonModal from "../reworkReasonModal";
import CategoryFieldsModal from "../CategoryFieldsModal";
import { updateSubTaskById, getSubTasksByParentTask } from "../../../api/service";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import {
  getSubTaskCategoryFields,
  needsCategoryFieldsForReview,
} from "../../../utils/categoryFields";

// Status options for different user roles
const employeeStatusOptions = [
  "todo",
  "in-progress",
  "paused",
  // "completed",
  "on-review",
];
const adminStatusOptions = [
  "todo",
  "in-progress",
  "paused",
  "on-review",
  "on-hold",
  "re-work",
  "approved",
  "client-approved",
  "completed",
];

// Define color schemes for each status
const statusColors = {
  todo: {
    text: "text-orange-500",
    bg: "bg-orange-50",
    border: "border-orange-200",
    hover: "hover:bg-orange-100",
  },
  "in-progress": {
    text: "text-blue-500",
    bg: "bg-blue-50",
    border: "border-blue-200",
    hover: "hover:bg-blue-100",
  },
  completed: {
    text: "text-green-500",
    bg: "bg-green-50",
    border: "border-green-200",
    hover: "hover:bg-green-100",
  },
  "on-review": {
    text: "text-purple-500",
    bg: "bg-purple-50",
    border: "border-purple-200",
    hover: "hover:bg-purple-100",
  },
  "on-hold": {
    text: "text-yellow-500",
    bg: "bg-yellow-50",
    border: "border-yellow-200",
    hover: "hover:bg-yellow-100",
  },
  paused: {
    text: "text-gray-500",
    bg: "bg-gray-50",
    border: "border-gray-200",
    hover: "hover:bg-gray-100",
  },
  "re-work": {
    text: "text-red-500",
    bg: "bg-red-50",
    border: "border-red-200",
    hover: "hover:bg-red-100",
  },
  approved: {
    text: "text-emerald-500",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    hover: "hover:bg-emerald-100",
  },
  "client-approved": {
    text: "text-indigo-500",
    bg: "bg-indigo-50",
    border: "border-indigo-200",
    hover: "hover:bg-indigo-100",
  },
};

const StatusButton = ({ taskDetails, disabled = false, showAllOptions = false }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isReworkModalOpen, setIsReworkModalOpen] = useState(false);
  const [isCategoryFieldsModalOpen, setIsCategoryFieldsModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(null);
  const buttonRef = useRef(null);
  const { isCompany } = useAuth();
  const queryClient = useQueryClient();
  const { mutate, isLoading } = useUpdateTaskById(taskDetails._id, () =>
    setMenuOpen(false)
  );
  const reworkMutation = useCreateReworkEvent(taskDetails._id);
  const { data: siblingSubtasks = [] } = useGetSubTasksByParentTask(taskDetails._id);

  // Get status options based on user role or explicit override
  const statusOptions = (isCompany || showAllOptions)
    ? adminStatusOptions.filter(status => status !== "client-approved" || (taskDetails?.requiresClientApproval || taskDetails?.taskFlow?.flows?.some(flow => flow.requiresClientApproval)))
    : employeeStatusOptions;

  // Close menu when clicking outside
  const handleClickOutside = (event) => {
    if (buttonRef.current && !buttonRef.current.contains(event.target)) {
      setMenuOpen(false);
    }
  };

  React.useEffect(() => {
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  // Handle status update
  const handleStatusUpdate = (status) => {
    if (disabled) return;

    if (taskDetails?.status !== status) {
      if (status === "re-work") {
        setPendingStatus(status);
        setIsReworkModalOpen(true);
        setMenuOpen(false);
        return;
      }

      if (status === "on-review" && needsCategoryFieldsForReview(taskDetails)) {
        setPendingStatus(status);
        setIsCategoryFieldsModalOpen(true);
        setMenuOpen(false);
        return;
      }

      // Optimistically update main task status
      queryClient.setQueryData(["getTaskById", taskDetails._id], (oldData) => {
        if (!oldData || !oldData.task) return oldData;
        return {
          ...oldData,
          task: {
            ...oldData.task,
            status: status
          }
        };
      });

      if (status === "on-hold") {
        // Optimistically update subtasks status
        queryClient.setQueryData(["subTasksByParentTask", taskDetails._id], (oldData) => {
          if (!oldData || !oldData.subTasks) return oldData;
          const newSubTasks = oldData.subTasks.map(st => {
            if (!["completed", "approved", "client-approved"].includes(st.status?.toLowerCase()) && st.status?.toLowerCase() !== "on-hold") {
              return { ...st, status: "on-hold", previousStatusBeforeHold: st.status };
            }
            return st;
          });
          return { ...oldData, subTasks: newSubTasks };
        });

        // Run API calls in background
        (async () => {
          try {
            const res = await getSubTasksByParentTask(taskDetails._id);
            const currentSubTasks = res?.subTasks || [];
            
            const uncompletedSubTasks = currentSubTasks.filter(
              (t) =>
                !["completed", "approved", "client-approved"].includes(
                  t.status?.toLowerCase()
                ) && t.status?.toLowerCase() !== "on-hold"
            );

            if (uncompletedSubTasks.length > 0) {
              await Promise.all(
                uncompletedSubTasks.map((st) =>
                  updateSubTaskById(st._id, { status: "on-hold", previousStatusBeforeHold: st.status })
                )
              );
              queryClient.invalidateQueries(["subTasksByParentTask", taskDetails._id]);
            }
          } catch (error) {
            console.error("Error updating subtasks status to on-hold:", error);
          }
        })();
      } else if (taskDetails?.status === "on-hold" && status !== "on-hold") {
        // Restore previous status for subtasks that were put on-hold
        queryClient.setQueryData(["subTasksByParentTask", taskDetails._id], (oldData) => {
          if (!oldData || !oldData.subTasks) return oldData;
          const newSubTasks = oldData.subTasks.map(st => {
            if (st.status === "on-hold" && st.previousStatusBeforeHold) {
              return { ...st, status: st.previousStatusBeforeHold, previousStatusBeforeHold: null };
            }
            return st;
          });
          return { ...oldData, subTasks: newSubTasks };
        });

        // Run API calls in background
        (async () => {
          try {
            const res = await getSubTasksByParentTask(taskDetails._id);
            const currentSubTasks = res?.subTasks || [];
            
            const onHoldSubTasks = currentSubTasks.filter(
              (t) => t.status?.toLowerCase() === "on-hold" && t.previousStatusBeforeHold
            );

            if (onHoldSubTasks.length > 0) {
              await Promise.all(
                onHoldSubTasks.map((st) =>
                  updateSubTaskById(st._id, { status: st.previousStatusBeforeHold, previousStatusBeforeHold: null })
                )
              );
              queryClient.invalidateQueries(["subTasksByParentTask", taskDetails._id]);
            }
          } catch (error) {
            console.error("Error restoring subtasks status from on-hold:", error);
          }
        })();
      }

      mutate(
        { status },
        {
          // A refused change (e.g. a website blog that is not ready) must not
          // stay on screen as if it worked
          onError: (error) => {
            queryClient.invalidateQueries({ queryKey: ["getTaskById", taskDetails._id] });
            toast.error(
              (typeof error === "string" ? error : error?.message) || "The status could not be changed"
            );
          },
        }
      );
    }
    setMenuOpen(false);
  };

  const handleReworkSubmit = (payload) => {
    reworkMutation.mutate(payload, {
      onSuccess: () => {
        mutate({ status: "re-work" });
        setIsReworkModalOpen(false);
        setPendingStatus(null);
      },
      onError: (error) => {
        console.error("Failed to send task to rework:", error);
      },
    });
  };

  const handleCategoryFieldsSubmit = (categoryFieldValues) => {
    mutate(
      { status: pendingStatus || "on-review", categoryFieldValues },
      {
        onSuccess: () => {
          setIsCategoryFieldsModalOpen(false);
          setPendingStatus(null);
        },
      }
    );
  };

  // Get color scheme based on current status
  const currentStatus = taskDetails?.status?.toLowerCase() || "todo";
  const colorScheme = statusColors[currentStatus] || statusColors["todo"];

  return (
    <div className="relative inline-block" ref={buttonRef}>
      {/* Button */}
      <button
        onClick={() => !disabled && setMenuOpen((prev) => !prev)}
        className={`text-xs font-medium flex items-center justify-between gap-x-2 px-4 h-8
                   ${colorScheme.text} ${colorScheme.bg} rounded-lg
                   border ${colorScheme.border} transition-all
                   ${disabled
            ? "opacity-60 cursor-not-allowed"
            : `cursor-pointer ${colorScheme.hover}`
          }`}
        disabled={disabled}
        title={disabled ? "You do not have permission to change status" : ""}
      >
        <span className="capitalize">{taskDetails?.status}</span>
        {!disabled && (
          <IoIosArrowDown
            className={`transform transition-transform ${menuOpen ? "rotate-180" : "rotate-0"
              }`}
          />
        )}
      </button>

      {/* Dropdown Menu */}
      {menuOpen && !disabled && (
        <div
          className="absolute right-0 top-full mt-2 w-32
                     bg-white shadow-md border border-gray-200 rounded-lg z-10"
        >
          {statusOptions.map((status) => {
            const isCurrentStatus =
              taskDetails?.status?.toLowerCase() === status?.toLowerCase();
            const statusColor = statusColors[status].text;

            return (
              <div
                key={status}
                className={`py-2 px-4 text-xs capitalize text-gray-700
                           cursor-pointer transition-all
                           hover:bg-gray-50 ${isCurrentStatus
                    ? `font-semibold ${statusColor}`
                    : ""
                  }`}
                onClick={() => handleStatusUpdate(status)}
              >
                {status}
              </div>
            );
          })}
        </div>
      )}

      <ReworkReasonModal
        isOpen={isReworkModalOpen}
        onClose={() => setIsReworkModalOpen(false)}
        onSubmit={handleReworkSubmit}
        isLoading={reworkMutation.isPending || isLoading}
        source="internal"
        originSubTask={siblingSubtasks[0]}
        siblingSubtasks={siblingSubtasks}
        parentTaskId={taskDetails._id}
      />
      <CategoryFieldsModal
        isOpen={isCategoryFieldsModalOpen}
        onClose={() => setIsCategoryFieldsModalOpen(false)}
        onSubmit={handleCategoryFieldsSubmit}
        isLoading={isLoading}
        fields={getSubTaskCategoryFields(taskDetails)}
        categoryName={taskDetails.taskCategory?.name}
      />
    </div>
  );
};

export default StatusButton;
