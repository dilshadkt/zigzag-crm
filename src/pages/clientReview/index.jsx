import { useQueryClient } from "@tanstack/react-query";
import React, { useEffect, useState, useRef } from "react";
import {
  FiAlertCircle,
  FiCalendar,
  FiClock,
  FiEye,
  FiCheckCircle,
  FiSend,
  FiChevronDown,
  FiList,
} from "react-icons/fi";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  useGetClientReviewTasks,
  useMarkSentToClient,
} from "../../api/hooks";
import Navigator from "../../components/shared/navigator";
import { useAuth } from "../../hooks/useAuth";
import socketService from "../../services/socketService";
import PrimaryButton from "../../components/shared/buttons/primaryButton";
import Task from "../../components/shared/task";
import SendToClientModal from "../../components/shared/SendToClientModal";
import { canSendAgain, needsResend } from "../../lib/clientReview";
import { CLIENT_PREVIEW_ENABLED } from "../../constants/clientPreview";
import FilterMenu from "../../components/projects/FilterMenu";
import { assetPath } from "../../utils/assetPath";
import TaskQuickFilters from "../../components/tasks/TaskQuickFilters";

// Work changed after it was sent counts as not sent
const isSentToClient = (task) => Boolean(task.sentToClientAt) && !needsResend(task);

const ClientReview = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filter = searchParams.get("filter");

  // Get current month in YYYY-MM format as default
  const getCurrentMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  };

  const taskMonth = searchParams.get("taskMonth") || getCurrentMonth();

  // Filter states
  const [showFilter, setShowFilter] = useState(false);
  const [activeFilters, setActiveFilters] = useState(null);
  const [filters, setFilters] = useState({
    search: "",
    priority: [],
    project: [],
    dateRange: {
      start: "",
      end: "",
    },
    sortBy: "dueDate",
    sortOrder: "asc",
  });

  const [showTasks, setShowTasks] = useState(() => {
    const saved = localStorage.getItem(`client_review_showTasks`);
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [showSubtasks, setShowSubtasks] = useState(() => {
    const saved = localStorage.getItem(`client_review_showSubtasks`);
    return saved !== null ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    localStorage.setItem(`client_review_showTasks`, JSON.stringify(showTasks));
  }, [showTasks]);

  useEffect(() => {
    localStorage.setItem(`client_review_showSubtasks`, JSON.stringify(showSubtasks));
  }, [showSubtasks]);

  const [superFilters, setSuperFilters] = useState({ assignedTo: [], project: [] });
  const [sentFilter, setSentFilter] = useState("all");
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target)) {
        setIsSortDropdownOpen(false);
      }
    };
    if (isSortDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSortDropdownOpen]);

  const markSentMutation = useMarkSentToClient();

  const handleSuperFilterChange = (type, value) => {
    setSuperFilters((prev) => ({ ...prev, [type]: value }));
  };

  const handleMultiSelectFilter = (type, value) => {
    setSuperFilters((prev) => {
      const currentValues = prev[type] || [];
      const newValues = currentValues.includes(value)
        ? currentValues.filter((v) => v !== value)
        : [...currentValues, value];
      return { ...prev, [type]: newValues };
    });
  };

  const getFilterOptions = (tasks) => {
    const usersMap = new Map();
    const projectsMap = new Map();

    tasks.forEach(task => {
      if (task.project?._id) {
        projectsMap.set(task.project._id, task.project);
      }
      if (task.assignedTo && Array.isArray(task.assignedTo)) {
        task.assignedTo.forEach(user => {
          if (user?._id) {
            usersMap.set(user._id, user);
          }
        });
      }
    });

    return {
      users: Array.from(usersMap.values()),
      projects: Array.from(projectsMap.values())
    };
  };

  // Get all client review tasks across the company
  const {
    data: clientReviewData,
    isLoading,
    refetch,
    error,
  } = useGetClientReviewTasks({
    page: 1,
    limit: 100,
    sortBy: "dueDate",
    sortOrder: "asc",
    taskMonth: taskMonth,
    reporterId: activeFilters?.reporterId,
  });
  const [filteredTasks, setFilteredTasks] = useState([]);

  // Auto-refresh when component mounts
  useEffect(() => {
    refetch();
  }, [refetch]);

  // Listen for real-time task status changes
  useEffect(() => {
    const handleTaskStatusChange = (data) => {
      console.log("📋 Task status changed in client-review:", data);

      // If a task was moved to "approved", refresh the task list
      if (data.newStatus === "approved") {
        console.log("🔄 Refreshing task list due to new approved task");
        refetch();

        // Show a toast notification for new approved task
        if (data.updatedBy && data.updatedBy._id !== user?._id) {
          // Only show notification if it wasn't the current user who moved the task
          const notification = document.createElement("div");
          notification.className =
            "fixed top-4 right-4 bg-blue-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 transform transition-all duration-300 translate-x-full";
          notification.innerHTML = `
            <div class="flex items-center gap-3">
              <div class="w-2 h-2 bg-white rounded-full animate-pulse"></div>
              <div>
                <div class="font-medium">New Task Approved</div>
                <div class="text-sm opacity-90">"${data.taskTitle}" approved by ${data.updatedBy.name}</div>
              </div>
            </div>
          `;
          document.body.appendChild(notification);

          // Animate in
          setTimeout(() => {
            notification.classList.remove("translate-x-full");
          }, 100);

          // Remove after 5 seconds
          setTimeout(() => {
            notification.classList.add("translate-x-full");
            setTimeout(() => {
              document.body.removeChild(notification);
            }, 300);
          }, 5000);
        }
      }
      // If a task was moved away from "approved", also refresh to remove it
      else if (data.oldStatus === "approved") {
        console.log("🔄 Refreshing task list due to task moved from approved");
        refetch();
      }
    };

    const handleNewNotification = (data) => {
      console.log("🔔 New notification in client-review:", data);
      // Refresh if it's a task-related notification
      if (data.type === "task_approved" || data.type === "task_updated") {
        refetch();
        // Also invalidate the client review query
        queryClient.invalidateQueries(["clientReviewTasks"]);
      }
    };

    // Set up socket listeners
    socketService.onTaskStatusChange(handleTaskStatusChange);
    socketService.onNewNotification(handleNewNotification);

    // Cleanup listeners on unmount
    return () => {
      socketService.offTaskStatusChange(handleTaskStatusChange);
      socketService.offNewNotification(handleNewNotification);
    };
  }, [refetch]);



  // Filter task based on the process and active filters
  const filterTasks = (tasks) => {
    return tasks.filter((task) => {
      // Apply URL-based filter first
      const today = new Date();
      let passesUrlFilter = true;

      switch (filter) {
        case "overdue":
          const dueDate = new Date(task.dueDate);
          passesUrlFilter = dueDate < today;
          break;
        case "today":
          const taskDueDate = new Date(task.dueDate);
          const todayStart = new Date(today);
          todayStart.setHours(0, 0, 0, 0);
          const todayEnd = new Date(today);
          todayEnd.setHours(23, 59, 59, 999);
          passesUrlFilter =
            taskDueDate >= todayStart && taskDueDate <= todayEnd;
          break;
        case "this-week":
          const weekStart = new Date(today);
          weekStart.setDate(today.getDate() - today.getDay());
          weekStart.setHours(0, 0, 0, 0);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
          weekEnd.setHours(23, 59, 59, 999);
          const taskWeekDate = new Date(task.dueDate);
          passesUrlFilter =
            taskWeekDate >= weekStart && taskWeekDate <= weekEnd;
          break;
      }

      if (!passesUrlFilter) return false;

      // Apply additional filters if activeFilters is set
      if (activeFilters) {
        // Filter by status
        if (
          activeFilters.status.length > 0 &&
          !activeFilters.status.includes(task.status)
        ) {
          return false;
        }

        // Filter by priority
        if (
          activeFilters.priority.length > 0 &&
          !activeFilters.priority.includes(task.priority)
        ) {
          return false;
        }

        // Filter by date range
        if (
          activeFilters.dateRange.startDate &&
          activeFilters.dateRange.endDate
        ) {
          const taskDate = new Date(task.dueDate);
          const startDate = new Date(activeFilters.dateRange.startDate);
          const endDate = new Date(activeFilters.dateRange.endDate);
          if (taskDate < startDate || taskDate > endDate) {
            return false;
          }
        }
      }

      // Filter by assignedTo (super filter)
      if (superFilters.assignedTo?.length > 0) {
        const taskAssigneeIds = task.assignedTo?.map(u => u._id) || [];
        const hasAssignee = superFilters.assignedTo.some(id => taskAssigneeIds.includes(id));
        if (!hasAssignee) return false;
      }

      // Filter by project (super filter)
      if (superFilters.project?.length > 0) {
        const projectId = task.project?._id;
        if (!projectId || !superFilters.project.includes(projectId)) return false;
      }

      const searchQuery = filters.search?.trim().toLowerCase();
      if (searchQuery) {
        const title = task.title?.toLowerCase() || "";
        const projectName = task.project?.name?.toLowerCase() || "";
        const assignees = (task.assignedTo || [])
          .map((u) => `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase())
          .join(" ");
        if (
          !title.includes(searchQuery) &&
          !projectName.includes(searchQuery) &&
          !assignees.includes(searchQuery)
        ) {
          return false;
        }
      }

      // Tasks / Subtasks visibility
      const isSubTask = task.parentTask || task.isSubTask;
      if (isSubTask && !showSubtasks) return false;
      if (!isSubTask && !showTasks) return false;

      if (sentFilter === "sent" && !isSentToClient(task)) return false;
      if (sentFilter === "unsent" && isSentToClient(task)) return false;

      return true;
    });
  };

  useEffect(() => {
    if (clientReviewData?.tasks) {
      console.log(
        "🔍 All client review tasks from API:",
        clientReviewData.tasks.length
      );

      // All tasks from this API are already approved status
      let filtered = filterTasks([...clientReviewData.tasks]);

      console.log("🔍 Tasks after filtering:", filtered.length);

      // Apply sorting
      filtered.sort((a, b) => {
        let aValue, bValue;

        switch (filters.sortBy) {
          case "title":
            aValue = a.title.toLowerCase();
            bValue = b.title.toLowerCase();
            break;
          case "priority":
            const priorityOrder = { high: 3, medium: 2, low: 1 };
            aValue = priorityOrder[a.priority] || 0;
            bValue = priorityOrder[b.priority] || 0;
            break;
          case "createdAt":
            aValue = new Date(a.createdAt);
            bValue = new Date(b.createdAt);
            break;
          case "updatedAt":
            aValue = new Date(a.updatedAt || a.createdAt);
            bValue = new Date(b.updatedAt || b.createdAt);
            break;
          default: {
            // dueDate: earliest deadline first; items with no deadline go last
            // whatever the direction.
            if (!a.dueDate !== !b.dueDate) return a.dueDate ? -1 : 1;
            aValue = new Date(a.dueDate || 0);
            bValue = new Date(b.dueDate || 0);
          }
        }

        if (filters.sortOrder === "desc") {
          return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
        } else {
          return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
        }
      });

      setFilteredTasks(filtered);
    }
  }, [clientReviewData, filter, activeFilters, filters, superFilters, showTasks, showSubtasks, sentFilter]);

  const handleFilterChange = (filters) => {
    setActiveFilters(filters);
  };

  const getFilterTitle = () => {
    switch (filter) {
      case "overdue":
        return "Overdue Tasks & Subtasks for Client Review";
      case "today":
        return "Today's Tasks & Subtasks for Client Review";
      case "this-week":
        return "This Week's Tasks & Subtasks for Client Review";
      default:
        return "Tasks & Subtasks for Client Review";
    }
  };

  const getFilterIcon = () => {
    switch (filter) {
      case "overdue":
        return FiAlertCircle;
      case "today":
        return FiCalendar;
      case "this-week":
        return FiClock;
      default:
        return FiCheckCircle;
    }
  };

  const getFilterColor = () => {
    switch (filter) {
      case "overdue":
        return "text-red-500";
      case "today":
        return "text-blue-500";
      case "this-week":
        return "text-green-500";
      default:
        return "text-teal-500";
    }
  };

  const getEmptyStateMessage = () => {
    if (isLoading) return "Loading tasks and subtasks...";

    if (filteredTasks.length === 0) {
      if (filter) {
        return `No tasks or subtasks for client review found for ${filter.replace(
          "-",
          " "
        )}`;
      }
      return "No tasks or subtasks are currently approved and ready for client review";
    }

    return "";
  };

  const getEntityId = (value) => {
    if (!value) return null;
    if (typeof value === "string") return value;
    return value._id || null;
  };

  const handleTaskClick = (task) => {
    const projectId = getEntityId(task.project);
    const parentTaskId = getEntityId(task.parentTask);
    const isSubtask = task.type === "subtask" || Boolean(parentTaskId);
    const destinationTaskId =
      isSubtask && parentTaskId ? parentTaskId : task._id;

    if (projectId) {
      // For a subtask, ask the task page to scroll to that subtask.
      navigate(
        `/projects/${projectId}/${destinationTaskId}${
          isSubtask && parentTaskId ? `?subtask=${task._id}` : ""
        }`
      );
      return;
    }

    if (isSubtask && parentTaskId) {
      navigate(`/tasks/${parentTaskId}?subtask=${task._id}`);
      return;
    }

    navigate(`/tasks/${task._id}`);
  };

  // With CLIENT_PREVIEW_ENABLED, sending (or changing the preview of a sent item)
  // goes through a modal where the team adds a small preview image. Otherwise
  // "Send to client" just sends.
  const [sendModalTask, setSendModalTask] = useState(null);

  const sendTask = (task, previewUrl) => {
    if (!task?._id || markSentMutation.isPending) return;
    const wasSent = Boolean(task.sentToClientAt) && !canSendAgain(task);
    markSentMutation.mutate(
      {
        itemId: task._id,
        isSubtask: task.type === "subtask" || Boolean(task.parentTask),
        previewUrl,
      },
      {
        onSuccess: (data) => {
          toast.success(
            wasSent ? "Preview updated" : data?.message || "Marked as sent to client"
          );
          setSendModalTask(null);
        },
        onError: (error) => {
          toast.error(
            error?.response?.data?.message || "Failed to mark as sent to client"
          );
        },
      }
    );
  };

  const openSendModal = (task) => {
    if (!task?._id) return;
    if (CLIENT_PREVIEW_ENABLED) setSendModalTask(task);
    else sendTask(task);
  };
  const handleSendToClient = ({ previewUrl }) => sendTask(sendModalTask, previewUrl);

  const sentCounts = React.useMemo(() => {
    const tasks = clientReviewData?.tasks || [];
    const sent = tasks.filter(isSentToClient).length;
    return {
      total: tasks.length,
      sent,
      unsent: tasks.length - sent,
    };
  }, [clientReviewData]);

  const formatMonthKey = (monthKey) => {
    if (monthKey === "Other") return "Other Tasks";
    const [year, month] = monthKey.split("-");
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleString('default', { month: 'long', year: 'numeric' });
  };

  const groupedTasks = React.useMemo(() => {
    const groups = {};
    filteredTasks.forEach(task => {
      let monthKey = "Other";
      const isSubTask = task.parentTask || task.isSubTask || task.type === "subtask";
      
      if (isSubTask) {
        const dateString = task.startDate || task.dueDate;
        if (dateString) {
          const date = new Date(dateString);
          monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        }
      } else {
        if (task.taskMonth) {
          monthKey = task.taskMonth;
        } else if (task.dueDate) {
          const date = new Date(task.dueDate);
          monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        }
      }

      if (!groups[monthKey]) {
        groups[monthKey] = [];
      }
      groups[monthKey].push(task);
    });

    // Month sections follow the chosen sort direction, so with the default
    // "deadline, earliest first" the oldest month (overdue work) comes first
    // instead of being pushed to the bottom.
    const ascending = filters.sortOrder !== "desc";
    return Object.keys(groups).sort((a, b) => {
      if (a === "Other") return 1;
      if (b === "Other") return -1;
      return ascending ? a.localeCompare(b) : b.localeCompare(a);
    }).map(key => ({
      key,
      title: formatMonthKey(key),
      tasks: groups[key]
    }));
  }, [filteredTasks, filters.sortOrder]);

  if (isLoading) {
    return (
      <div className="h-screen w-full flexCenter">
        <img src={assetPath("icons/loading.svg")} alt="" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 md:mb-6">
              <div className="flex items-start gap-2 md:gap-3 min-w-0">
                <Navigator />
                <div className="min-w-0">
                  <h3 className="text-base md:text-lg font-medium text-gray-800 leading-snug">
                    {getFilterTitle()}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {filteredTasks.length} item
                    {filteredTasks.length !== 1 ? "s" : ""} for client review
                    {clientReviewData?.statistics && (
                      <span className="ml-2">
                        ({clientReviewData.statistics.total} total)
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 shrink-0 self-end sm:self-auto items-center">
                <PrimaryButton
                  icon={"/icons/refresh.svg"}
                  className={"bg-white hover:bg-gray-50 transition-colors"}
                  onclick={() => refetch()}
                />
                <PrimaryButton
                  icon={"/icons/filter.svg"}
                  className={"bg-white hover:bg-gray-50 transition-colors"}
                  onclick={() => setShowFilter(true)}
                />
              </div>
            </div>

            {/* Search */}
            <div className="mb-3 md:mb-4">
              <label className="w-full text-sm text-[#91929E]">
                <span className="sr-only">Search tasks</span>
                <div className="flex items-center gap-2 rounded-full bg-white border border-[#E4E6E8] px-3 py-2.5">
                  <img src="/icons/search.svg" alt="" className="h-4 w-4 shrink-0" />
                  <input
                    type="text"
                    value={filters.search}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, search: e.target.value }))
                    }
                    placeholder="Search by title, project, or assignee"
                    className="w-full bg-transparent text-sm text-[#0A1629] placeholder:text-[#91929E] focus:outline-none"
                  />
                </div>
              </label>
            </div>
            
            {/* Quick Filters */}
            <div className="mb-4 md:mb-6">
              <TaskQuickFilters
                superFilters={superFilters}
                onFilterChange={handleSuperFilterChange}
                onMultiSelectFilter={handleMultiSelectFilter}
                users={getFilterOptions(clientReviewData?.tasks || []).users}
                projects={getFilterOptions(clientReviewData?.tasks || []).projects}
                showTasks={showTasks}
                showSubtasks={showSubtasks}
                onToggleTasks={() => setShowTasks((prev) => !prev)}
                onToggleSubtasks={() => setShowSubtasks((prev) => !prev)}
                className="flex-wrap"
                extraFilters={
                  <>
                    {[
                      { id: "all", label: "All", count: sentCounts.total },
                      { id: "unsent", label: "Not sent", count: sentCounts.unsent },
                      { id: "sent", label: "Sent to client", count: sentCounts.sent },
                    ].map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSentFilter(option.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors border ${
                          sentFilter === option.id
                            ? "bg-teal-100 text-teal-700 border-teal-200"
                            : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                        }`}
                      >
                        {option.id === "sent" && <FiSend className="h-3 w-3" />}
                        {option.label}
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            sentFilter === option.id
                              ? "bg-teal-600 text-white"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {option.count}
                        </span>
                      </button>
                    ))}
                    
                    {/* Divider */}
                    <div className="w-px h-6 bg-gray-300"></div>
                    
                    {/* Sort Dropdown */}
                    <div className="relative" ref={sortDropdownRef}>
                      <button
                        onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                        className={`flex items-center cursor-pointer gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 border bg-white text-gray-700 border-gray-200 hover:bg-gray-50`}
                        title="Sort Tasks"
                      >
                        <FiList className="text-sm" />
                        <span className="truncate">
                          {filters.sortBy === "dueDate" && "Deadline (earliest first)"}
                          {filters.sortBy === "updatedAt" && filters.sortOrder === "desc" && "Sort by Review Time (Newest)"}
                          {filters.sortBy === "updatedAt" && filters.sortOrder === "asc" && "Sort by Review Time (Oldest)"}
                        </span>
                        <FiChevronDown
                          className={`text-xs transition-transform duration-200 ${
                            isSortDropdownOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isSortDropdownOpen && (
                        <div className="absolute top-full right-0 mt-1 w-56 bg-white border border-gray-200 rounded-md shadow-lg z-50 py-1">
                          {[
                            { value: "dueDate-asc", label: "Deadline (earliest first)" },
                            { value: "updatedAt-desc", label: "Sort by Review Time (Newest)" },
                            { value: "updatedAt-asc", label: "Sort by Review Time (Oldest)" },
                          ].map((option) => {
                            const isSelected = `${filters.sortBy}-${filters.sortOrder}` === option.value;
                            return (
                              <button
                                key={option.value}
                                onClick={() => {
                                  const [sortBy, sortOrder] = option.value.split('-');
                                  setFilters((prev) => ({ ...prev, sortBy, sortOrder }));
                                  setIsSortDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-100 transition-colors duration-150 flex items-center justify-between ${
                                  isSelected ? "bg-blue-50 text-blue-700" : "text-gray-700"
                                }`}
                              >
                                <span>{option.label}</span>
                                {isSelected && <FiCheckCircle className="text-blue-600 w-3 h-3" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                }
              />
            </div>

            {/* Tasks List */}
            <div className="flex flex-col h-full pb-5 gap-y-4 rounded-xl overflow-hidden overflow-y-auto">
              {filteredTasks.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                    <FiCheckCircle className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    No tasks or subtasks for client review
                  </h3>
                  <p className="text-gray-500">{getEmptyStateMessage()}</p>
                </div>
              ) : (
                groupedTasks.map((group) => (
                  <div key={group.key} className="mb-6 last:mb-0">
                    <div className="sticky top-0 z-10 bg-gray-50 pb-3 pt-1">
                      <h4 className="text-md font-semibold text-gray-700 flex items-center gap-2">
                        <FiCalendar className="w-4 h-4 text-gray-500" />
                        {group.title}
                        <span className="text-sm font-normal text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full ml-2">
                          {group.tasks.length}
                        </span>
                      </h4>
                    </div>
                    <div className="flex flex-col gap-y-2">
                      {group.tasks.map((task, index) => (
                        <Task
                          key={task._id}
                          task={task}
                          onClick={handleTaskClick}
                          isBoardView={false}
                          index={index}
                          compact
                          showWorkPreview
                          onSendToClient={openSendModal}
                          onEditPreview={CLIENT_PREVIEW_ENABLED ? openSendModal : undefined}
                          isSendingToClient={
                            markSentMutation.isPending &&
                            markSentMutation.variables?.itemId === task._id
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {CLIENT_PREVIEW_ENABLED && (
      <SendToClientModal
        isOpen={Boolean(sendModalTask)}
        onClose={() => setSendModalTask(null)}
        title={sendModalTask?.title}
        isSent={Boolean(sendModalTask?.sentToClientAt)}
        existingPreviewUrl={sendModalTask?.clientPreview?.url || ""}
        isSubmitting={markSentMutation.isPending}
        onSubmit={handleSendToClient}
      />
      )}

      <FilterMenu
        isOpen={showFilter}
        setShowModalFilter={setShowFilter}
        onFilterChange={handleFilterChange}
      />
    </div>
  );
};

export default ClientReview;
