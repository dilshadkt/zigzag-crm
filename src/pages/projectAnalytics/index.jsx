import React, { useMemo } from "react";
import Header from "../../components/shared/header";
import { useActiveProjectCards } from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import ProjectCard from "../../components/shared/projectCard";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  MdOutlineKeyboardArrowRight,
  MdOutlineKeyboardArrowLeft,
} from "react-icons/md";

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;
const toMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const ProjectListShimmer = () => {
  return (
    <div className="flex flex-col gap-y-3 animate-pulse">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="bg-white border border-gray-100 rounded-3xl p-4 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 bg-gray-200 rounded"></div>
            <div className="h-6 w-16 bg-gray-200 rounded-full"></div>
          </div>
          <div className="h-5 w-3/4 bg-gray-200 rounded"></div>
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 bg-gray-200 rounded"></div>
            <div className="h-3 w-20 bg-gray-200 rounded"></div>
          </div>
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((avatar) => (
              <div key={avatar} className="h-8 w-8 bg-gray-200 rounded-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const ProjectsAnalytics = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [searchParams, setSearchParams] = useSearchParams();
  const storageKey = user?._id ? `projectAnalytics-selected-date-${user._id}` : null;

  // The month in the address wins (the dashboard card sends its own month),
  // then the month this user last picked here, then the current month.
  const urlMonth = searchParams.get("taskMonth");
  const taskMonth = useMemo(() => {
    if (MONTH_KEY.test(urlMonth || "")) return urlMonth;
    const saved = storageKey ? new Date(localStorage.getItem(storageKey) || NaN) : null;
    return toMonthKey(saved && !isNaN(saved.getTime()) ? saved : new Date());
  }, [urlMonth, storageKey]);

  const [year, month] = taskMonth.split("-").map(Number);
  // First of the month: stepping months from the 31st would skip short ones
  const selectedDate = new Date(year, month - 1, 1);

  const { data: projects, isLoading, isFetching } = useActiveProjectCards(taskMonth);

  const selectMonth = (date) => {
    if (storageKey) localStorage.setItem(storageKey, date.toISOString());
    setSearchParams({ taskMonth: toMonthKey(date) }, { replace: true });
  };
  const goToPreviousMonth = () => selectMonth(new Date(year, month - 2, 1));
  const goToNextMonth = () => selectMonth(new Date(year, month, 1));
  const resetToCurrentMonth = () => selectMonth(new Date());

  // Display only the month name and year
  const dateRange = selectedDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Check if the selected month is different from current month
  const isCurrentMonth =
    selectedDate.getMonth() === new Date().getMonth() &&
    selectedDate.getFullYear() === new Date().getFullYear();

  const handleProjectClick = (projectId) => {
    navigate(`/projects-analytics/${projectId}`);
  };

  return (
    <section className="flex flex-col">
      <div className="flexBetween gap-x-4">
        <div>
          <Header>Active Projects ({projects?.length || 0})</Header>
          <p className="text-xs text-[#7D8592] mt-1">
            Completed, paused and on-hold projects are not included. Progress and
            task counts are for {dateRange}.
          </p>
        </div>
        <div
          className="h-8 md:h-11 flexCenter text-sm gap-x-2 text-[#0A1629] px-3 md:px-5
         rounded-md md:rounded-[14px] w-fit bg-[#E6EDF5]"
        >
          <button
            onClick={goToPreviousMonth}
            className="p-1 hover:bg-gray-200 rounded-full transition-colors"
            title="Previous month"
          >
            <MdOutlineKeyboardArrowLeft className="w-4 h-4" />
          </button>
          <img src="/icons/calender.svg" alt="" className="w-4 md:w-5" />
          <span
            className={`text-xs whitespace-nowrap md:text-base 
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
            className="p-1 hover:bg-gray-200 rounded-full transition-colors"
            title="Next month"
          >
            <MdOutlineKeyboardArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="mt-5 relative min-h-[200px]">
        {isLoading ? (
          <ProjectListShimmer />
        ) : (
          <>
            {isFetching && (
              <div className="absolute inset-0 z-10 bg-white/80 backdrop-blur-sm rounded-3xl p-1 pointer-events-none">
                <ProjectListShimmer />
              </div>
            )}
            <div
              className={`flex flex-col gap-y-3 ${
                isFetching ? "opacity-40" : ""
              }`}
            >
              {projects?.length === 0 && (
                <p className="py-10 text-center text-sm text-gray-500">
                  No active projects
                </p>
              )}
              {projects?.map((project) => (
                <ProjectCard
                  key={project?._id}
                  project={project}
                  viewMore
                  onClick={() => handleProjectClick(project?._id)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default ProjectsAnalytics;
