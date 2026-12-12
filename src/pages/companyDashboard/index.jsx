import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  MdOutlineKeyboardArrowRight,
  MdOutlineKeyboardArrowLeft,
} from "react-icons/md";
import CompanyProgressStats from "../../components/dashboard/companyProgressStats";
import WorkLoad from "../../components/dashboard/workload";
import PendingWork from "../../components/dashboard/workload/events";
import ActivityStream from "../../components/dashboard/activityStream";
import NearestEvents from "../../components/dashboard/nearestEvents";
import { Link } from "react-router-dom";
import { useCompanyProjects } from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import ProjectCard, { ProjectCardShimmer } from "../../components/shared/projectCard";
import { useNavigate } from "react-router-dom";
import DashboardCampaigns from "../../components/dashboard/campaigns";
import DailyChecklistDrawer from "../../components/dashboard/dailyChecklist/DailyChecklistDrawer";
import ProjectDeadlineAlerts from "../../components/dashboard/projectDeadlineAlerts";
import CompletionTrendChart from "../../components/dashboard/performanceChart";
import EmployeesTodayStatus from "../../components/dashboard/EmployeesTodayStatus";
import DashboardRanking from "../../components/dashboard/DashboardRanking";
import EmployeeTodayTasks from "../../components/dashboard/EmployeeTodayTasks";
import TodayReworkTasks from "../../components/dashboard/TodayReworkTasks";
import ActionRequiredBanner from "../../components/dashboard/ActionRequiredBanner";
import AttentionPanel from "../../components/dashboard/attention/AttentionPanel";
import { useCanSeeAttention } from "../../components/dashboard/attention/api";
import AIAssistant from "../../components/dashboard/AIAssistant";
import VirtualOfficeButton from "../../components/dashboard/virtualOffice/VirtualOfficeButton";

const CompanyDashboard = () => {
  const { companyId, user } = useAuth();
  const { hasPermission } = usePermissions();
  const canSeeAttention = useCanSeeAttention();
  const navigate = useNavigate();

  // Check if user has permission to view daily checklist
  const canViewDailyChecklist = hasPermission("dashboard", "viewDailyChecklist") || hasPermission("dashboard", "viewAllChecklistData");

  // Debug: Log companyId to ensure it's available
  useEffect(() => {
    if (!companyId) {
      console.warn("CompanyDashboard: companyId is not available");
    }
  }, [companyId]);

  // Get user-specific localStorage key
  const getStorageKey = (userId) => {
    return userId
      ? `company-dashboard-selected-date-${userId}`
      : "company-dashboard-selected-date";
  };

  // State for managing the selected month with persistence
  const [selectedDate, setSelectedDate] = useState(() => {
    return new Date();
  });

  // Initialize selectedDate from localStorage when user is available
  useEffect(() => {
    if (user?._id) {
      const storageKey = getStorageKey(user._id);
      const savedDate = localStorage.getItem(storageKey);
      if (savedDate) {
        const parsedDate = new Date(savedDate);
        if (!isNaN(parsedDate.getTime())) {
          setSelectedDate(parsedDate);
        }
      } else {
        setSelectedDate(new Date());
      }
    }
  }, [user?._id]);

  // Calculate taskMonth in YYYY-MM format
  const taskMonth = `${selectedDate.getFullYear()}-${(
    selectedDate.getMonth() + 1
  )
    .toString()
    .padStart(2, "0")}`;

  // Fetch company projects - no limit for company dashboard to show all projects
  const {
    data: companyProjects,
    isLoading: isLoadingProjects,
    error: projectsError,
  } = useCompanyProjects(
    companyId,
    0, // 0 means no limit - show all projects
    taskMonth,
    { view: "cards" }
  );

  // Debug: Log projects data to help troubleshoot
  useEffect(() => {
    if (companyProjects !== undefined) {
      console.log("CompanyDashboard - Projects data:", {
        companyProjects,
        isArray: Array.isArray(companyProjects),
        length: Array.isArray(companyProjects) ? companyProjects.length : "N/A",
        companyId,
        taskMonth,
      });
    }
    if (projectsError) {
      console.error("CompanyDashboard - Projects error:", projectsError);
    }
  }, [companyProjects, projectsError, companyId, taskMonth]);

  // Live projects with work for the selected month still unfinished (planned
  // deliverables left, or open tasks), least complete first.
  const projects = useMemo(() => {
    const list = Array.isArray(companyProjects) ? companyProjects : [];
    const WORK_TYPES = ["reels", "poster", "motionPoster", "shooting", "motionGraphics"];
    return list
      .filter((p) => !["completed", "paused", "on-hold"].includes(p?.status))
      .filter((p) => {
        if (p?.monthActiveTasks > 0) return true;
        const month = p?.workDetails?.find((d) => d.month === taskMonth);
        if (!month) return false;
        // `count` is what is still left to deliver
        return [...WORK_TYPES.map((type) => month[type]), ...(month.other || [])].some(
          (work) => work?.total > 0 && work.count > 0
        );
      })
      .sort(
        (a, b) =>
          (a.progress || 0) - (b.progress || 0) ||
          (b.monthActiveTasks || 0) - (a.monthActiveTasks || 0)
      );
  }, [companyProjects, taskMonth]);

  // Persist the selected date whenever it changes
  useEffect(() => {
    if (user?._id) {
      const storageKey = getStorageKey(user._id);
      localStorage.setItem(storageKey, selectedDate.toISOString());
    }
  }, [selectedDate, user?._id]);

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

  // Display only the month name and year
  const dateRange = selectedDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Check if the selected month is different from current month
  const isCurrentMonth =
    selectedDate.getMonth() === new Date().getMonth() &&
    selectedDate.getFullYear() === new Date().getFullYear();

  const [headerSlot, setHeaderSlot] = useState(null);
  useEffect(() => {
    setHeaderSlot(document.getElementById("header-date-slot"));
  }, []);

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
          <img src="/icons/calender.svg" alt="" className="w-4 shrink-0 opacity-70" />
          <span
            className={`text-xs whitespace-nowrap sm:text-sm font-medium 
              cursor-pointer hover:text-blue-600 transition-colors text-center flex-1 ${!isCurrentMonth ? "text-blue-600 font-medium" : ""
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

      {/* Planners, HR and leave approvers get the full list; department heads keep the conflict banner */}
      {canSeeAttention ? <AttentionPanel /> : <ActionRequiredBanner />}

      {/* Company Progress Stats Section */}
      <div className="w-full">
        <CompanyProgressStats taskMonth={taskMonth} />
      </div>

      <ProjectDeadlineAlerts />

      <div className="w-full mt-5">
        <CompletionTrendChart userId={null} />
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-3  mt-3">
        {/* Workload section */}
        <div className="lg:col-span-2 min-w-0">
          <WorkLoad />
        </div>

        {/* AI Assistant */}
        <div className="lg:col-span-1 min-w-0">
          <AIAssistant />
        </div>
      </div>

      {/* Projects Section */}
      <div className="w-full grid gap-y-5 grid-cols-1 lg:grid-cols-9">
        <div className="px-1 md:px-4 md:h-[470px] pb-3 pt-3 md:pt-5 flex flex-col rounded-3xl col-span-1 lg:col-span-6 min-w-0">
          <div className="flex items-center justify-between w-full gap-2">
            <h4 className="font-semibold text-base md:text-lg text-gray-800">Unfinished this month</h4>
            <Link
              to="/projects-analytics"
              className="text-[#3F8CFF] text-sm cursor-pointer flex items-center gap-x-1 shrink-0"
            >
              <span>View all</span>
              <MdOutlineKeyboardArrowRight />
            </Link>
          </div>
          {/* Project list section */}
          <div className="flex flex-col h-full gap-y-2 md:gap-y-3 mt-3">
            {isLoadingProjects ? (
              <div className="flex flex-col h-full gap-y-2 md:gap-y-3">
                <ProjectCardShimmer />
                <ProjectCardShimmer />
                <ProjectCardShimmer />
              </div>
            ) : projects.length > 0 ? (
              projects.slice(0, 3).map((project) => (
                <ProjectCard
                  key={project?._id}
                  project={project}
                  onClick={() => {
                    navigate(`/projects/${project?._id}`);
                  }}
                />
              ))
            ) : (
              <div className="flex items-center justify-center h-full min-h-[100px]">
                <p className="text-gray-500 text-center">
                  All planned work for this month is done
                </p>
              </div>
            )}
          </div>
          {/* Campaigns Section */}
          <DashboardCampaigns />
        </div>
        {/* Sidebar: Activity stream and nearest events */}
        <div className="flex flex-col gap-5 lg:col-span-3 min-w-0">
          <ActivityStream />
          <NearestEvents selectedDate={selectedDate} />
        </div>
      </div>

      {/* Team Insights Section */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-6 mt-5">
        <div className="lg:col-span-8 min-w-0">
          <EmployeesTodayStatus />
        </div>
        <div className="lg:col-span-4 min-w-0">
          <DashboardRanking />
        </div>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-7 gap-3 md:gap-4 mt-5 pb-5">
        <div className="lg:col-span-5 min-w-0 flex flex-col gap-4 md:gap-6">
          <EmployeeTodayTasks />
        </div>
        <div className="lg:col-span-2 flex flex-col gap-4 md:gap-6 min-w-0">
          <TodayReworkTasks />
        </div>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-6 pb-5">
        <div className="lg:col-span-6 xl:col-span-4 min-w-0">
          <PendingWork taskMonth={taskMonth} />
        </div>
      </div>

      {/* Daily Checklist Drawer */}
      {canViewDailyChecklist && <DailyChecklistDrawer />}
    </section>
  );
};

export default CompanyDashboard;
