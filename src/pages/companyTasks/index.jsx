import React, { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  useGetCompanyTasksFiltered,
  useGetCompanyTodayTasks,
} from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import { useTaskFilters } from "../../hooks/useTaskFilters";
import { useTaskData } from "../../hooks/useTaskData";
import {
  useOverdueTaskGroups,
  useCompletedTaskGroups,
  useOnHoldTaskGroups,
} from "./useTaskGroups";
import { getFilterTitle, getFilterIcon, getFilterColor } from "./filterUtils";
import CompanyTasksHeader from "./CompanyTasksHeader";
import LoadingState from "./LoadingState";
import ErrorState from "./ErrorState";
import TaskQuickFilters from "../../components/tasks/TaskQuickFilters";
import TaskList from "../../components/tasks/TaskList";
import CompanyTodayBoard from "../../components/tasks/CompanyTodayBoard";
import TaskGroup from "./TaskGroup";

const CompanyTasks = ({ filter: propFilter }) => {
  const { companyId } = useAuth();
  const [searchParams] = useSearchParams();
  const urlFilter = searchParams.get("filter");
  const filter = propFilter || urlFilter;
  const taskMonth = searchParams.get("taskMonth");

  // State for task visibility toggles with persistence
  const [showTasks, setShowTasks] = useState(() => {
    const saved = localStorage.getItem(`company_tasks_${filter}_showTasks`);
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [showSubtasks, setShowSubtasks] = useState(() => {
    const saved = localStorage.getItem(`company_tasks_${filter}_showSubtasks`);
    return saved !== null ? JSON.parse(saved) : true;
  });

  // Today's work can be shown as a board or the plain list; remembered per browser
  const [todayView, setTodayView] = useState(() => {
    try {
      return localStorage.getItem("companyTodayView") === "board" ? "board" : "list";
    } catch {
      return "list";
    }
  });
  const changeTodayView = (next) => {
    setTodayView(next);
    try {
      localStorage.setItem("companyTodayView", next);
    } catch {
      /* storage unavailable: the choice just won't persist */
    }
  };

  // Persist visibility toggles
  React.useEffect(() => {
    localStorage.setItem(`company_tasks_${filter}_showTasks`, JSON.stringify(showTasks));
  }, [showTasks, filter]);

  React.useEffect(() => {
    localStorage.setItem(`company_tasks_${filter}_showSubtasks`, JSON.stringify(showSubtasks));
  }, [showSubtasks, filter]);

  // Use custom hooks for filters
  const {
    superFilters,
    handleFilterChange,
    handleMultiSelectFilter,
    clearAllFilters,
    hasActiveFilters,
  } = useTaskFilters(`company_tasks_${filter}`);

  // Determine which data to use based on filter
  const isTodayFilter = filter === "today";

  // ALWAYS call both hooks, but control them with 'enabled' option
  // This ensures hooks are called in the same order every render
  const { data: allTasksData, isLoading: allTasksLoading } =
    useGetCompanyTasksFiltered(companyId, taskMonth, {
      filter,
      superFilters,
      enabled: !isTodayFilter, // Only fetch when NOT today filter
    });

  const {
    data: todayTasksData,
    isLoading: todayTasksLoading,
    error: todayTasksError,
  } = useGetCompanyTodayTasks(taskMonth, {
    superFilters,
    enabled: isTodayFilter, // Only fetch when IS today filter
  });

  // Determine loading state based on active filter
  const isLoading = isTodayFilter ? todayTasksLoading : allTasksLoading;

  // Get filtered tasks from the appropriate data source
  const { filteredTasks, getFilterOptions } = useTaskData(
    allTasksData,
    todayTasksData,
    filter
  );


  // Group tasks for special filters
  const overdueTaskGroups = useOverdueTaskGroups(filter, filteredTasks);
  const completedTaskGroups = useCompletedTaskGroups(filter, filteredTasks);
  const onHoldTaskGroups = useOnHoldTaskGroups(filter, filteredTasks);

  const shouldGroupOverdue =
    filter === "overdue" && overdueTaskGroups.length > 0;
  const shouldGroupCompleted =
    filter === "completed" && completedTaskGroups.length > 0;
  const shouldGroupOnHold = filter === "on-hold" && onHoldTaskGroups.length > 0;

  // Get unique filter options from tasks
  const { users, projects, departments } = getFilterOptions();

  // Get filter metadata
  const filterTitle = getFilterTitle(filter);
  const FilterIcon = getFilterIcon(filter);
  const filterColor = getFilterColor(filter);

  // Calculate the actual task count AFTER applying visibility filters
  // This is the fix for the count discrepancy issue
  const visibleTaskCount = useMemo(() => {
    return filteredTasks.filter((task) => {
      const isSubTask = task?.parentTask || task?.isSubTask;
      if (isSubTask && !showSubtasks) return false;
      if (!isSubTask && !showTasks) return false;
      return true;
    }).length;
  }, [filteredTasks, showSubtasks, showTasks]);

  const showTodayBoard = isTodayFilter && todayView === "board";
  const boardItems = useMemo(
    () =>
      filteredTasks.filter((task) => {
        const isSubTask = task?.parentTask || task?.isSubTask;
        return isSubTask ? showSubtasks : showTasks;
      }),
    [filteredTasks, showSubtasks, showTasks]
  );

  // Show error message if there's an error
  if (isTodayFilter && todayTasksError) {
    return (
      <ErrorState
        title={filterTitle}
        FilterIcon={FilterIcon}
        getFilterColor={() => filterColor}
        error={todayTasksError}
      />
    );
  }

  // Show loading state
  if (isLoading) {
    return (
      <LoadingState
        title={filterTitle}
        FilterIcon={FilterIcon}
        getFilterColor={() => filterColor}
      />
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 bg-gray-50">
      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="flex-1 overflow-y-auto min-h-0 px-1 md:px-0">
          <div className={showTodayBoard ? "flex flex-col h-full" : ""}>
            <CompanyTasksHeader
              title={filterTitle}
              taskCount={visibleTaskCount}
              users={users}
              projects={projects}
              superFilters={superFilters}
              handleFilterChange={handleFilterChange}
              handleMultiSelectFilter={handleMultiSelectFilter}
              clearAllFilters={clearAllFilters}
              hasActiveFilters={hasActiveFilters}
            />

            {/* Search and Quick Filters */}
            <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-3 md:gap-4 mb-2">
              {/* Search */}
              <div className="md:flex-1 md:min-w-[220px]">
                <label className="w-full text-sm text-[#91929E]">
                  <span className="sr-only">Search tasks</span>
                  <div className="flex items-center gap-2 rounded-full bg-white border border-[#E4E6E8] md:border-gray-200 px-3 py-2.5">
                    <img
                      src="/icons/search.svg"
                      alt=""
                      className="h-4 w-4 shrink-0"
                    />
                    <input
                      type="text"
                      value={superFilters.search || ""}
                      onChange={(e) => handleFilterChange("search", e.target.value)}
                      placeholder="Search by title, project, or assignee"
                      className="w-full bg-transparent text-sm text-[#0A1629] placeholder:text-[#91929E] focus:outline-none"
                    />
                  </div>
                </label>
              </div>

              {isTodayFilter && (
                <div className="flex shrink-0 self-start md:self-auto rounded-lg border border-gray-200 bg-white p-0.5 text-xs font-semibold">
                  {["board", "list"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => changeTodayView(mode)}
                      className={`rounded-md px-3 py-1.5 capitalize transition-colors ${
                        todayView === mode
                          ? "bg-[#3F8CFF] text-white"
                          : "text-gray-500 hover:text-gray-800"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              )}

              {/* Quick Filters */}
              <div className="min-w-0 md:flex-none md:max-w-full">
                <TaskQuickFilters
                  superFilters={superFilters}
                  onFilterChange={handleFilterChange}
                  onMultiSelectFilter={handleMultiSelectFilter}
                  users={users}
                  projects={projects}
                  departments={isTodayFilter ? departments : undefined}
                  showTasks={showTasks}
                  showSubtasks={showSubtasks}
                  onToggleTasks={() => setShowTasks((prev) => !prev)}
                  onToggleSubtasks={() => setShowSubtasks((prev) => !prev)}
                  className="flex-wrap"
                />
              </div>
            </div>

            <div
              className={
                showTodayBoard
                  ? "flex-1 min-h-[360px] pb-3"
                  : "flex flex-col h-full pb-5 gap-y-2 rounded-xl overflow-hidden overflow-y-auto"
              }
            >
              {showTodayBoard ? (
                <CompanyTodayBoard items={boardItems} />
              ) : shouldGroupOverdue ? (
                <div className="space-y-6">
                  {overdueTaskGroups.map((group) => (
                    <TaskGroup
                      key={group.key}
                      group={group}
                      showSubtasks={showSubtasks}
                      showTasks={showTasks}
                      filter={filter}
                    />
                  ))}
                </div>
              ) : shouldGroupCompleted ? (
                <div className="space-y-6">
                  {completedTaskGroups.map((group) => (
                    <TaskGroup
                      key={group.key}
                      group={group}
                      showSubtasks={showSubtasks}
                      showTasks={showTasks}
                      filter={filter}
                    />
                  ))}
                </div>
              ) : shouldGroupOnHold ? (
                <div className="space-y-6">
                  {onHoldTaskGroups.map((group) => (
                    <TaskGroup
                      key={group.key}
                      group={group}
                      showSubtasks={showSubtasks}
                      showTasks={showTasks}
                      filter={filter}
                    />
                  ))}
                </div>
              ) : (
                <TaskList
                  tasks={filteredTasks}
                  showSubtasks={showSubtasks}
                  showTasks={showTasks}
                  filter={filter}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompanyTasks;
