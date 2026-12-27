import React, { lazy, Suspense, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Header from "../../components/shared/header";
import {
  MdOutlineKeyboardArrowLeft,
  MdOutlineKeyboardArrowRight,
} from "react-icons/md";
import WorkLoad from "../../components/dashboard/workload";
import PendingWork from "../../components/dashboard/workload/events";
import NearestEvents from "../../components/dashboard/nearestEvents";
// import EmployeeWorkDetails from "../../components/dashboard/employeeWorkDetails";
import { useGetEmployeeProjects } from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import EmployeeProgressStats from "../../components/dashboard/employeeProgressStats";
import CompanyProgressStats from "../../components/dashboard/companyProgressStats";
import DashboardProjects from "../../components/dashboard/dashboardProjects";
import CompletionTrendChart from "../../components/dashboard/performanceChart";
import ActionRequiredBanner from "../../components/dashboard/ActionRequiredBanner";
import MedicalDocumentReminder from "../../components/dashboard/MedicalDocumentReminder";
import SupportDoneNotice from "../../components/dashboard/SupportDoneNotice";
import PolicyPendingNotice from "../../components/dashboard/PolicyPendingNotice";
import AIAssistant from "../../components/dashboard/AIAssistant";
import VirtualOfficeButton from "../../components/dashboard/virtualOffice/VirtualOfficeButton";

// Lazy load the EmployeeWorkDetails component
const EmployeeWorkDetails = lazy(
  () => import("../../components/dashboard/employeeWorkDetails"),
);

import DailyChecklistDrawer from "../../components/dashboard/dailyChecklist/DailyChecklistDrawer";
import EmployeeTodayTasks from "../../components/dashboard/EmployeeTodayTasks";
import EmployeesTodayStatus from "../../components/dashboard/EmployeesTodayStatus";
import TodayReworkTasks from "../../components/dashboard/TodayReworkTasks";
import DashboardRanking from "../../components/dashboard/DashboardRanking";
import CompanyDashboard from "../companyDashboard";

const Dashboard = () => {
  const { companyId, user } = useAuth();

  if (user?.role === "company-admin") {
    return <CompanyDashboard />;
  }

  const { hasPermission } = usePermissions();

  // Permission checks
  const canEditTasks = hasPermission("tasks", "edit");
  const canCreateTask = hasPermission("tasks", "create");
  // User is considered "privileged" if they can both create and edit tasks
  const isPrivilegedUser = canEditTasks && canCreateTask;
  const isEmployee = true; // Force employee (personal) view for Main Dashboard
  const isCompanyAdmin = false;

  // Check if user has permission to view daily checklist
  const canViewDailyChecklist =
    hasPermission("dashboard", "viewDailyChecklist") ||
    hasPermission("dashboard", "viewAllChecklistData");

  // Check if user has permission to view campaign details
  const canViewCampaignDetails = hasPermission(
    "dashboard",
    "viewCampaignDetails",
  );

  // Check if user has viewAll tasks permission
  const canViewAllTasks = hasPermission("tasks", "viewAll");
  // State for managing the selected month
  // Default to current date initially
  const [selectedDate, setSelectedDate] = useState(() => {
    return new Date();
  });

  const [headerSlot, setHeaderSlot] = useState(null);
  useEffect(() => {
    setHeaderSlot(document.getElementById("header-date-slot"));
  }, []);

  // Calculate taskMonth in YYYY-MM format
  const taskMonth = `${selectedDate.getFullYear()}-${(
    selectedDate.getMonth() + 1
  )
    .toString()
    .padStart(2, "0")}`;

  const { data: employeeProjectsData, isLoading: isLoadingProjects } =
    useGetEmployeeProjects(user?._id ? user._id : null, taskMonth, {
      view: "cards",
    });

  const activeEmployeeProjects =
    employeeProjectsData?.projects?.filter((p) => p.status !== "paused") || [];

  const projects = activeEmployeeProjects;

  // Navigation functions for month selection
  const goToPreviousMonth = () => {
    const newDate = new Date(selectedDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setSelectedDate(newDate);
  };

  const goToNextMonth = () => {
    const newDate = new Date(selectedDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setSelectedDate(newDate);
  };

  const resetToCurrentMonth = () => {
    setSelectedDate(new Date());
  };

  // Calculate date range for display (current month)
  const startOfMonth = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    1,
  );
  const endOfMonth = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth() + 1,
    0,
  );

  // Display only the month name and year
  const dateRange = selectedDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Check if the selected month is different from current month
  const isCurrentMonth =
    selectedDate.getMonth() === new Date().getMonth() &&
    selectedDate.getFullYear() === new Date().getFullYear();

  const monthFilter = (
        <div
          className="h-11 sm:h-12 flex items-center justify-center gap-x-1 sm:gap-x-2 text-gray-700 px-2 sm:px-3 rounded-[14px] bg-white shrink-0"
        >
          <button
            onClick={goToPreviousMonth}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
            title="Previous month"
          >
            <MdOutlineKeyboardArrowLeft className="w-4 h-4" />
          </button>
          <img
            src="/icons/calender.svg"
            alt=""
            loading="lazy"
            className="w-4 shrink-0 opacity-70"
          />
          <span
            className={`text-xs whitespace-nowrap sm:text-sm font-medium 
              cursor-pointer hover:text-blue-600 transition-colors text-center flex-1 ${
                !isCurrentMonth ? "text-blue-600 font-medium" : ""
              }`}
            onClick={resetToCurrentMonth}
            title={
              !isCurrentMonth
                ? "Click to reset to current month"
                : "Current month"
            }
          >
            {dateRange}
            {!isCurrentMonth && <span className="ml-1 text-xs">(Viewing)</span>}
          </span>
          <button
            onClick={goToNextMonth}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
            title="Next month"
          >
            <MdOutlineKeyboardArrowRight className="w-4 h-4" />
          </button>
        </div>
  );

  return (
    <section className="flex flex-col gap-1 pb-4">
      {headerSlot &&
        createPortal(
          <div className="flex items-center gap-2">
            <VirtualOfficeButton />
            {monthFilter}
          </div>,
          headerSlot
        )}

      <ActionRequiredBanner />

      {/* Long sick leave waiting for the employee's medical document */}
      <MedicalDocumentReminder />

      {/* Bug reports and feature requests of theirs that are now Done */}
      <PolicyPendingNotice />
      <SupportDoneNotice />

      {/* Progress Stats Section - Show different components based on user role and permissions */}
      <div className="w-full ">
        <EmployeeProgressStats taskMonth={taskMonth} />
      </div>

      <div className="w-full grid grid-cols-1 gap-2 md:gap-6 mt-4">
        <div className="min-w-0">
          <Suspense fallback={<div>Loading Employee Work Details...</div>}>
            <EmployeeWorkDetails />
          </Suspense>
        </div>
      </div>

      <DashboardProjects
        isEmployee={true}
        projects={projects}
        isLoading={isLoadingProjects}
        user={user}
        isCompanyAdmin={false}
        canViewCampaignDetails={canViewCampaignDetails}
        selectedDate={selectedDate}
      />

      {/* Team Insights Section */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-6 mt-5 pb-5">
        <div className="lg:col-span-6 xl:col-span-4 min-w-0">
          <DashboardRanking />
        </div>
        <div className="lg:col-span-6 xl:col-span-4 min-w-0">
          <NearestEvents selectedDate={selectedDate} />
        </div>
        <div className="lg:col-span-6 xl:col-span-4 min-w-0 flex flex-col gap-4 md:gap-6">
          <TodayReworkTasks />
        </div>
        <div className="lg:col-span-6 xl:col-span-4 min-w-0">
          <AIAssistant />
        </div>
      </div>

      {/* Daily Checklist Drawer - Passing projectsForChecklist to ensure all projects are considered, not just the sliced ones */}
      {canViewDailyChecklist && <DailyChecklistDrawer />}
    </section>
  );
};

export default Dashboard;
