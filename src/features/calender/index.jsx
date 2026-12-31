import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  startOfMonth,
  subMonths,
} from "date-fns";
import React, { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import { useCalendarDataOptimized } from "./hooks/useCalendarDataOptimized";
import {
  CalendarGrid,
  CalendarHeader,
  EventFilters,
  EventsModal,
} from "./components";
import UnscheduledTasksModal from "./components/UnscheduledTasksModal";
import WorkloadStrip from "./components/WorkloadStrip";
import RebalancePanel from "./components/rebalance/RebalancePanel";
import MovePreview from "./components/rebalance/MovePreview";
import { PLAN_SCOPE, projectNames } from "./components/rebalance/PlanScope";
import { useGetDailyLoad } from "./api";
import { useActualWork } from "./hooks/useActualWork";
import { ActualWorkStrip } from "./components/ActualWork";
import AddTask from "../../components/projects/addTask";
import {
  useCreateTaskFromBoard,
  useGetAllEmployees,
  useCompanyProjects,
} from "../../api/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { uploadSingleFile } from "../../api/service";
import { processAttachments, cleanTaskData } from "../../lib/attachmentUtils";
import {
  toggleEventFilter,
  setAssignerFilter,
  setProjectFilter,
  setCurrentDate as setCalendarCurrentDate,
  reloadCalendarState,
  togglePublishPendingFilter,
} from "../../store/slice/calendarSlice";

const Calendar = () => {
  const dispatch = useDispatch();
  const {
    eventFilters,
    assignerFilter,
    projectFilter,
    publishPendingOnly,
    currentDate: persistedCurrentDate,
  } = useSelector((state) => state.calendar);

  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();

  // Permission checks
  const canEditTasks = hasPermission("tasks", "edit");
  const canCreateTask = hasPermission("tasks", "create");

  // User is considered "privileged" for calendar purposes if they can both create and edit tasks
  const isPrivilegedUser = canEditTasks && canCreateTask;
  // If user is employee but has task admin privileges, treat them as non-employee (admin-view) for calendar
  const isEmployee = user?.role === "employee" && !isPrivilegedUser;
  // Rebalancing moves other people's work: same rule as the server
  const canRebalance = user?.role === "company-admin" || isPrivilegedUser;
  const [rebalanceOpen, setRebalanceOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // With a project filter on, plans move only those projects unless the admin
  // picks "All projects". Kept from Visualise to Review, reset on each opening.
  const [planScope, setPlanScope] = useState(PLAN_SCOPE.selected);
  const openPlan = (open) => {
    setPlanScope(PLAN_SCOPE.selected);
    open(true);
  };

  // Default to current month
  const [currentDate, setCurrentDate] = useState(() => new Date());

  // Reload calendar state when user changes to get user-specific persisted filters
  useEffect(() => {
    if (user?._id) {
      dispatch(reloadCalendarState());
    }
  }, [user?._id, dispatch]);

  // Set current date to current month on initial load
  useEffect(() => {
    if (user?._id) {
      dispatch(setCalendarCurrentDate(new Date().toISOString()));
    }
  }, [user?._id, dispatch]);


  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDayData, setSelectedDayData] = useState(null);
  const [showModalTask, setShowModalTask] = useState(false);
  const [selectedDateForTask, setSelectedDateForTask] = useState(null);
  // Starting values for the Add Task form, captured once when a day is clicked so
  // later re-renders (or filter changes) never overwrite what the user edits
  const [taskStartValues, setTaskStartValues] = useState({});
  const [showUnscheduledModal, setShowUnscheduledModal] = useState(false);
  const [selectedDateForScheduling, setSelectedDateForScheduling] =
    useState(null);

  // Get projects and employees data for AddTask modal only when it is open
  const { data: projectsData } = useCompanyProjects(
    showModalTask ? user?.company : null
  );
  const { data: employeesData } = useGetAllEmployees(showModalTask);

  const navigate = useNavigate();
  // Task creation hook
  const { mutate: createTask, isPending: isCreatingTask } =
    useCreateTaskFromBoard((data) => {
      setShowModalTask(false);
      // Refresh calendar data after task creation
      queryClient.invalidateQueries(["calendarData"]);
      queryClient.invalidateQueries({ queryKey: ["dailyLoad"] });
      if (data?.data?.task?._id) {
        const t = data.data.task;
        if (t.project) {
          navigate(`/projects/${t.project}/${t._id}`);
        } else {
          navigate(`/tasks/${t._id}`);
        }
      }
    });

  // Custom hook to manage calendar data (optimized with single API call)
  const { calendarData, isLoading } = useCalendarDataOptimized(
    currentDate,
    eventFilters,
    assignerFilter,
    projectFilter,
    publishPendingOnly
  );

  const handlePrevMonth = () => {
    const newDate = subMonths(currentDate, 1);
    setCurrentDate(newDate);
    dispatch(setCalendarCurrentDate(newDate.toISOString()));
  };

  const handleNextMonth = () => {
    const newDate = addMonths(currentDate, 1);
    setCurrentDate(newDate);
    dispatch(setCalendarCurrentDate(newDate.toISOString()));
  };

  const firstDay = startOfMonth(currentDate);
  const lastDay = endOfMonth(currentDate);
  const daysInMonth = eachDayOfInterval({ start: firstDay, end: lastDay });

  // Filtered to one employee (admin view): show their load per day against
  // their daily task limit, from today to the end of the month shown.
  const loadEmployeeId =
    !isEmployee && assignerFilter?.length === 1 ? assignerFilter[0] : null;
  const todayKey = format(new Date(), "yyyy-MM-dd");
  const monthStartKey = format(firstDay, "yyyy-MM-dd");
  const monthEndKey = format(lastDay, "yyyy-MM-dd");
  const loadFrom = monthStartKey > todayKey ? monthStartKey : todayKey;
  const showLoad = Boolean(loadEmployeeId) && loadFrom <= monthEndKey;
  const { data: loadData, isLoading: isLoadLoading } = useGetDailyLoad({
    userIds: loadEmployeeId ? [loadEmployeeId] : [],
    from: loadFrom,
    to: monthEndKey,
    enabled: showLoad,
  });
  const loadPerson = showLoad ? loadData?.people?.[0] || null : null;
  const loadByDay = useMemo(
    () => (loadPerson ? new Map(loadPerson.days.map((day) => [day.date, day])) : null),
    [loadPerson]
  );

  // Work really done, up to today: apart from the planned hours above
  const showActual = monthStartKey <= todayKey && !publishPendingOnly;
  const { byDay: actualByDay, month: actualMonth } = useActualWork({
    from: monthStartKey,
    to: monthEndKey < todayKey ? monthEndKey : todayKey,
    assignerFilter,
    projectFilter,
    enabled: showActual,
  });

  // The projects the calendar is filtered by, with the names this month knows
  const filterProjects = (projectFilter || []).map((id) => ({
    _id: id,
    name: calendarData.filterOptions.projects.find((p) => String(p.id || p._id) === String(id))?.name || null,
  }));

  // Calculate day of week for the first day (0 = Sunday, 6 = Saturday)
  const firstDayOfWeek = firstDay.getDay();

  // Generate blank days to fill the calendar grid properly
  const blankDays = Array(firstDayOfWeek)
    .fill(null)
    .map((_, index) => ({ day: "", date: "", fullDate: null }));

  // Days in the current month
  const calendarDays = [
    ...blankDays,
    ...daysInMonth.map((date) => ({
      day: format(date, "EEE"),
      date: format(date, "d"),
      fullDate: date,
    })),
  ];

  // Toggle event filter
  const handleToggleEventFilter = (filterType) => {
    dispatch(toggleEventFilter(filterType));
  };

  const handleTogglePublishPending = () => {
    dispatch(togglePublishPendingFilter());
  };

  // Handle assigner filter change
  const handleAssignerFilterChange = (assignerId) => {
    dispatch(setAssignerFilter(assignerId));
  };

  // Handle project filter change
  const handleProjectFilterChange = (projectId) => {
    dispatch(setProjectFilter(projectId));
  };

  // Open modal with events for selected day
  const openEventsModal = (date) => {
    const { projects, tasks, subtasks, birthdays, pastRounds } =
      calendarData.getItemsForDate(date);

    setSelectedDayData({
      date,
      projects,
      tasks,
      subtasks,
      birthdays,
      pastRounds,
      formattedDate: format(date, "EEEE, MMMM d, yyyy"),
    });
    setModalOpen(true);
  };

  // Close modal
  const closeModal = () => {
    setModalOpen(false);
    setSelectedDayData(null);
  };

  // Handle menu item click from calendar day
  const handleMenuItemClick = (action, date) => {
    if (action === "create-task" && canCreateTask) {
      setSelectedDateForTask(date);
      setTaskStartValues({
        startDate: format(date, "yyyy-MM-dd"),
        dueDate: format(date, "yyyy-MM-dd"),
        // Carry over what the calendar is filtered by
        ...(projectFilter?.length === 1 ? { project: projectFilter[0] } : {}),
        ...(assignerFilter?.length ? { assignedTo: [...assignerFilter] } : {}),
      });
      setShowModalTask(true);
    } else if (action === "unscheduled-tasks" && canCreateTask) {
      setSelectedDateForScheduling(date);
      setShowUnscheduledModal(true);
    }
    // Add other actions here as needed
  };

  // Handle add task
  const handleAddTask = async (values, { resetForm }) => {
    try {
      const updatedValues = cleanTaskData(values);
      updatedValues.creator = user?._id;

      // Set the selected date as the start date if no start date is provided
      if (selectedDateForTask && !values.startDate) {
        updatedValues.startDate = format(selectedDateForTask, "yyyy-MM-dd");
      }

      // Process attachments if any
      if (values?.attachments && values.attachments.length > 0) {
        const processedAttachments = await processAttachments(
          values.attachments,
          uploadSingleFile
        );
        updatedValues.attachments = processedAttachments;
      }

      // Handle project field
      if (values.project === "other" || !values.project) {
        updatedValues.project = null;
        // Remove project-specific fields for "Other" project
        delete updatedValues.taskGroup;
        delete updatedValues.extraTaskWorkType;
        delete updatedValues.taskFlow;
      }

      // Create the task
      createTask(updatedValues, {
        onSuccess: () => {
          resetForm();
          setSelectedDateForTask(null);
        },
        onError: (error) => {
          console.error("Failed to create task:", error);
          alert("Failed to create task. Please try again.");
        },
      });
    } catch (error) {
      console.error("Error processing task data:", error);
      alert("Failed to process task data. Please try again.");
    }
  };

  return (
    <section className="flex flex-col  h-full">
      <div className="flex flex-col gap-2 mb-2 relative z-20">
        <EventFilters
          eventFilters={eventFilters}
          onToggleFilter={handleToggleEventFilter}
          onTogglePublishPending={handleTogglePublishPending}
          assignerFilter={assignerFilter}
          onAssignerFilterChange={handleAssignerFilterChange}
          projectFilter={projectFilter}
          onProjectFilterChange={handleProjectFilterChange}
          publishPendingOnly={publishPendingOnly}
          calendarData={calendarData}
          canEditTasks={canEditTasks}
        />
      </div>
      <div
        className="w-full h-full  flex flex-col overflow-hidden
         bg-white rounded-3xl"
      >
        <div
          className="min-h-[48px] relative w-full flex items-center justify-center 
         border-b border-[#E6EBF5]"
        >
          {/* Calendar Header */}
          <CalendarHeader
            currentDate={currentDate}
            firstDay={firstDay}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            isLoading={isLoading}
          />
        </div>
        {showLoad && (
          <WorkloadStrip
            person={loadPerson}
            isLoading={isLoadLoading}
            onRebalance={canRebalance ? () => openPlan(setRebalanceOpen) : undefined}
            onPreview={canRebalance ? () => openPlan(setPreviewOpen) : undefined}
            projectLabel={filterProjects.length ? projectNames(filterProjects) : ""}
          />
        )}
        <ActualWorkStrip month={actualMonth} monthName={format(currentDate, "MMMM")} />
        {/* Calendar Grid */}
        <CalendarGrid
          calendarDays={calendarDays}
          calendarData={calendarData}
          isLoading={isLoading}
          onOpenModal={openEventsModal}
          onMenuItemClick={handleMenuItemClick}
          isEmployee={isEmployee}
          canCreateTask={canCreateTask}
          loadByDay={loadByDay}
          loadName={loadPerson?.name || ""}
          actualByDay={actualByDay}
        />
      </div>
      {/* Event Type Filters */}

      {/* Events Modal */}
      <EventsModal
        isOpen={modalOpen}
        selectedDayData={selectedDayData}
        onClose={closeModal}
        calendarData={calendarData}
        isEmployee={isEmployee}
        actual={selectedDayData ? actualByDay?.get(format(selectedDayData.date, "yyyy-MM-dd")) : null}
      />

      {/* Add Task Modal */}
      <AddTask
        isOpen={showModalTask}
        setShowModalTask={setShowModalTask}
        projects={projectsData || []}
        onSubmit={handleAddTask}
        teams={employeesData?.employees || []}
        selectedMonth={format(currentDate, "yyyy-MM")}
        isLoading={isCreatingTask}
        showProjectSelection={true}
        initialValues={taskStartValues}
      />

      {previewOpen && loadEmployeeId && (
        <MovePreview
          key={loadEmployeeId}
          userId={loadEmployeeId}
          name={loadPerson?.name}
          projects={filterProjects}
          scope={planScope}
          onScopeChange={setPlanScope}
          onClose={() => setPreviewOpen(false)}
          onReview={() => {
            setPreviewOpen(false);
            setRebalanceOpen(true);
          }}
        />
      )}

      {rebalanceOpen && loadEmployeeId && (
        <RebalancePanel
          key={loadEmployeeId}
          userId={loadEmployeeId}
          name={loadPerson?.name}
          projects={filterProjects}
          scope={planScope}
          onScopeChange={setPlanScope}
          onClose={() => setRebalanceOpen(false)}
        />
      )}

      {/* Unscheduled Tasks Modal */}
      <UnscheduledTasksModal
        isOpen={showUnscheduledModal}
        onClose={() => {
          setShowUnscheduledModal(false);
          setSelectedDateForScheduling(null);
        }}
        selectedDate={selectedDateForScheduling}
      />
    </section>
  );
};

export default Calendar;
