import React from "react";

// Components
import AddTask from "../../components/projects/addTask";
import BoardFilters from "./components/BoardFilters";
import BoardCapacity from "../../features/capacity/BoardCapacity";
import BoardStatusColumn from "./components/BoardStatusColumn";
import { statusConfig } from "./components/StatusConfig";

// Hooks
import { useBoard } from "./hooks/useBoard";

const Board = () => {
  const {
    user,
    selectedProject,
    setSelectedProject,
    selectedPriority,
    setSelectedPriority,
    selectedMonth,
    setSelectedMonth,
    selectedAssignee,
    setSelectedAssignee,
    selectedTypes,
    setSelectedTypes,
    searchQuery,
    setSearchQuery,
    showModalTask,
    setShowModalTask,
    canCreateTask,
    boardFilters,
    columnsEnabled,
    counts,
    taskCounts,
    subtaskCounts,
    projects,
    assignees,
    isCreatingTask,
    handleRefresh,
    handleAddTask,
    handleTaskDrop,
  } = useBoard();

  // Admins: the filtered person, or the team. Everyone else: their own days.
  const chosen = assignees?.find((person) => person._id === selectedAssignee);
  const capacityPeople =
    user?.role !== "company-admin" ? (user?._id ? [user] : []) : chosen ? [chosen] : assignees || [];

  return (
    <div className="col-span-4 overflow-hidden h-full flex flex-col">
      <BoardFilters
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        selectedProject={selectedProject}
        onProjectChange={setSelectedProject}
        projects={projects}
        selectedPriority={selectedPriority}
        onPriorityChange={setSelectedPriority}
        user={user}
        selectedAssignee={selectedAssignee}
        onAssigneeChange={setSelectedAssignee}
        assignees={assignees}
        selectedTypes={selectedTypes}
        onTypesChange={setSelectedTypes}
        canCreateTask={canCreateTask}
        onAddTaskClick={() => setShowModalTask(true)}
        onRefresh={handleRefresh}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <p className="px-1 pb-2 text-[11px] text-gray-500" data-testid="count-basis">
        Main tasks filed under this month and subtasks that start in it, by their status now. For work by the day it was
        finished, see the Calendar.
      </p>

      <BoardCapacity
        single={capacityPeople.length === 1}
        people={capacityPeople}
      />

      <div className="flex h-full  overflow-x-auto pb-2 scrollbar-thin 
      scrollbar-thumb-gray-300 scrollbar-track-gray-100 project-details-scroll">
        {Object.entries(statusConfig).map(([status, config]) => (
          <BoardStatusColumn
            key={status}
            status={status}
            config={config}
            filters={boardFilters}
            enabled={columnsEnabled}
            count={counts[status] || 0}
            taskCount={taskCounts ? taskCounts[status] || 0 : undefined}
            subtaskCount={subtaskCounts?.[status] || 0}
            onDrop={handleTaskDrop}
          />
        ))}
      </div>

      <AddTask
        isOpen={showModalTask}
        setShowModalTask={setShowModalTask}
        projects={projects}
        onSubmit={handleAddTask}
        teams={assignees}
        selectedMonth={selectedMonth}
        isLoading={isCreatingTask}
        showProjectSelection={true}
      />
    </div>
  );
};

export default Board;
