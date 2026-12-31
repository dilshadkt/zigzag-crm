import React, { useState } from "react";
import ProjectCard from "../../shared/projectCard";
import {
  useGetEmployeeProjects,
  useGetEmployeeTeams,
  useGetEmployeeVacations,
  useGetEmployeeTasks,
  useGetLeavePolicy,
} from "../../../api/hooks";
import { useAuth } from "../../../hooks/useAuth";
import Dropdown from "../../shared/dropdown";
import EmployeeCard from "../../shared/employeeCard";
import Progress from "../../shared/progress";
import LeaveCard from "../../shared/LeaveCard";
import { useNavigate } from "react-router-dom";
import EmployeeProgressStats from "../../dashboard/employeeProgressStats";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { getLeaveLimits, isOnProbation, formatLeaveBalance } from "../../../utils/leaveEntitlement";
import ProbationTrack from "../../employee/ProbationTrack";
import { ThemeToggle } from "../appearance";

const EmployeeSettings = () => {
  const { user } = useAuth();
  const [activePage, setActivePage] = useState("Overview");
  const [selectedProject, setSelectedProject] = useState("");
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const navigate = useNavigate();

  // Current month key in format YYYY-MM, similar to other task views
  const currentMonthKey = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;

  const { data: projectsData, isLoading: isLoadingProjects } =
    useGetEmployeeProjects(user?._id);
  const { data: teamsData, isLoading: isLoadingTeams } = useGetEmployeeTeams(
    user?._id,
    selectedProject
  );
  // Limit tasks to the current month so overview cards show current month status
  const { data: tasksData } = useGetEmployeeTasks(user?._id, {
    taskMonth: currentMonthKey,
  });

  const projects = projectsData?.projects || [];
  const tasks = tasksData?.tasks || [];
  const subTasks = tasksData?.subTasks || [];

  // Combine tasks and subtasks so overview stats match other parts of the app
  const allTasks = [...tasks, ...subTasks];

  React.useEffect(() => {
    if (projects.length > 0 && !selectedProject) {
      setSelectedProject(projects[0]._id);
    }
  }, [projects, selectedProject]);

  const projectOptions = projects.map((project) => ({
    value: project._id,
    label: project.name,
  }));

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((prev) => prev - 1);
    } else {
      setSelectedMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((prev) => prev + 1);
    } else {
      setSelectedMonth((prev) => prev + 1);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flexBetween flex-wrap gap-3 mb-5">
        <div className="flex bg-[#E6EDF5] rounded-full p-1">
          {["Overview", "Projects", "Teams", "Vacations"].map((item, index) => (
            <button
              key={index}
              onClick={() => setActivePage(item)}
              className={`${
                activePage === item
                  ? `bg-[#3F8CFF] text-white`
                  : `bg-[#E6EDF5] text-[#0A1629]`
              } text-sm py-2 px-6 
              cursor-pointer rounded-full font-medium transition-all duration-200`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
        <ThemeToggle />
        {activePage === "Vacations" && (
          <div className="flex items-center gap-3 bg-[#E6EDF5] px-4 py-1.5 rounded-full font-medium text-sm text-[#0A1629]">
            <button
              onClick={handlePrevMonth}
              className="p-1 hover:bg-white/40 rounded-full transition-all text-[#3F8CFF]"
            >
              <FiChevronLeft size={18} />
            </button>
            <span className="min-w-[120px] text-center select-none">
              {monthNames[selectedMonth - 1]} {selectedYear}
            </span>
            <button
              onClick={handleNextMonth}
              className="p-1 hover:bg-white/40 rounded-full transition-all text-[#3F8CFF]"
            >
              <FiChevronRight size={18} />
            </button>
          </div>
        )}
        </div>
      </div>

      {activePage === "Teams" && (
        <div className="mb-4">
          <Dropdown
            options={projectOptions}
            value={selectedProject}
            onChange={setSelectedProject}
            placeholder="Select project"
            className="w-64 bg-[#E6EDF5] rounded-lg font-medium"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {activePage === "Overview" &&
          (isLoadingProjects ? (
            <OverviewSkeleton />
          ) : (
            <Overview projects={projects} tasks={allTasks} user={user} />
          ))}
        {activePage === "Projects" && (
          <Projects projects={projects} isLoading={isLoadingProjects} />
        )}
        {activePage === "Teams" && <Teams teams={teamsData?.teams || []} />}
        {activePage === "Vacations" && (
          <Vacations
            employeeId={user?._id}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            employee={user}
          />
        )}
      </div>
    </div>
  );
};

const OverviewSkeleton = () => (
  <div className="space-y-6 animate-pulse">
    <div className="grid grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="bg-gray-50 rounded-2xl h-24" />
      ))}
    </div>
    <div className="space-y-4">
      <div className="flexBetween">
        <div className="h-6 w-32 bg-gray-100 rounded-lg" />
        <div className="h-4 w-16 bg-gray-50 rounded-lg" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 bg-gray-50 rounded-2xl w-full" />
        ))}
      </div>
    </div>
  </div>
);

const Overview = ({ projects, tasks, user }) => {
  const navigate = useNavigate();

  // Calculate quick stats
  // Same rule as the dashboard's Active Projects number
  const activeProjects = projects.filter(
    (project) => !["completed", "paused", "on-hold"].includes(project?.status)
  ).length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(
    (task) => task.status === "completed"
  ).length;
  // Treat both "pending" and "todo" as pending to match task filters elsewhere
  const pendingTasks = tasks.filter(
    (task) => task.status === "pending" || task.status === "todo"
  ).length;

  return (
    <div className="space-y-6">
      {/* Quick Stats Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-blue-50 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-blue-600">
            {activeProjects}
          </div>
          <div className="text-sm text-gray-600">Active Projects</div>
        </div>
        <div className="bg-green-50 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-green-600">
            {completedTasks}
          </div>
          <div className="text-sm text-gray-600">Completed Tasks</div>
        </div>
        <div className="bg-orange-50 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-orange-600">
            {pendingTasks}
          </div>
          <div className="text-sm text-gray-600">Pending Tasks</div>
        </div>
        <div className="bg-purple-50 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-purple-600">{totalTasks}</div>
          <div className="text-sm text-gray-600">Total Tasks</div>
        </div>
      </div>

      {/* Recent Projects */}
      <div>
        <div className="flexBetween mb-4">
          <h3 className="text-lg font-semibold text-gray-800">
            Recent Projects
          </h3>
          <button
            onClick={() => navigate("/projects")}
            className="text-[#3F8CFF] text-sm hover:underline"
          >
            View all
          </button>
        </div>
        <div className="space-y-3">
          {projects.slice(0, 3).map((project) => (
            <ProjectCard
              key={project._id}
              project={project}
              onClick={() => navigate(`/projects/${project.name}`)}
            />
          ))}
          {projects.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No projects assigned yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Projects = ({ projects, isLoading }) => {
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="text-center w-full h-full flex items-center justify-center text-gray-500">
        Loading projects...
      </div>
    );
  }

  if (projects?.length === 0) {
    return (
      <div className="text-center w-full h-full flex items-center justify-center text-gray-500">
        No projects found for you
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {projects?.map((project) => (
        <ProjectCard
          key={project?._id}
          project={project}
          onClick={() => navigate(`/projects/${project?.name}`)}
        />
      ))}
    </div>
  );
};

const Teams = ({ teams }) => {
  if (!teams || teams.length === 0) {
    return (
      <div className="text-center w-full h-full flex items-center justify-center text-gray-500">
        No team members found for the selected project
      </div>
    );
  }

  return (
    <div className="w-full grid grid-cols-3 gap-4">
      {teams.map((team) => (
        <EmployeeCard
          key={team._id}
          employee={{
            name: `${team.firstName} ${team.lastName}`,
            email: team.email,
            profile: team.profileImage,
            position: team.position,
            level: team.level,
            progress_value: team.progressValue,
          }}
          className="bg-white h-fit"
        />
      ))}
    </div>
  );
};

const Vacations = ({ employeeId, selectedMonth, selectedYear, employee }) => {
  const { data, isLoading } = useGetEmployeeVacations(
    employeeId,
    selectedMonth,
    selectedYear
  );

  const { user } = useAuth();
  const { data: leavePolicy } = useGetLeavePolicy(user?.company);
  const employeeRecord = employee || data?.employee || user;
  const onProbation = isOnProbation(employeeRecord);

  const limits = getLeaveLimits(employeeRecord, leavePolicy || []);
  const vacationLimit = limits.vacation;
  const sickLeaveLimit = limits.sick_leave;
  const remoteWorkLimit = limits.remote_work;

  const unpaidLimit = limits.unpaid_leave;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-4 border-[#E6EBF5] border-t-[#3F8CFF] rounded-full animate-spin"></div>
      </div>
    );
  }

  // Balance counts pending requests too, so a request reserves its days.
  const { vacations } = data || { vacations: [] };
  const summary = data?.used || data?.summary || {};

  if (onProbation) {
    const unpaidRemaining =
      unpaidLimit == null
        ? null
        : Math.max(0, unpaidLimit - (summary?.unpaid_leave || 0));
    return (
      <div className="flex flex-col w-full h-full overflow-y-auto space-y-6">
        <ProbationTrack employee={employeeRecord} />
        <div className="bg-white rounded-3xl p-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-1">
            Don't have paid leave in probation
          </h3>
          <p className="text-sm text-gray-500 mb-5">
            Only unpaid leave or on duty can be requested during probation.
          </p>
          <p className="text-sm font-medium text-slate-600">
            Unpaid leave: {unpaidRemaining == null ? "Unlimited" : formatLeaveBalance(unpaidRemaining, unpaidLimit)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full h-full overflow-y-auto space-y-6">
      <div className="grid grid-cols-3 gap-5">
        <div className="p-6 rounded-3xl bg-white">
          <div className="flex flex-col">
            <div className="flex items-center w-fit relative justify-start">
              <Progress
                size={62}
                currentValue={vacationLimit - (summary?.vacation || 0)}
                target={vacationLimit}
                DefaultPathColor="#15C0E6"
              />
              <span className="absolute w-fit h-fit m-auto top-0 left-0 right-0 bottom-0 flexCenter text-2xl font-semibold text-[#15C0E6]">
                {vacationLimit - (summary?.vacation || 0)}
              </span>
            </div>
            <h4 className="mt-3 mb-1 font-semibold text-gray-800">Vacation</h4>
            <p className="text-xs text-gray-400 font-medium">
              {vacationLimit - (summary?.vacation || 0)}/{vacationLimit} days
              available
            </p>
          </div>
        </div>
        <div className="p-6 rounded-3xl bg-white">
          <div className="flex flex-col">
            <div className="flex items-center w-fit relative justify-start">
              <Progress
                size={62}
                currentValue={sickLeaveLimit - (summary?.sick_leave || 0)}
                target={sickLeaveLimit}
                DefaultPathColor="#F65160"
              />
              <span className="absolute w-fit h-fit m-auto top-0 left-0 right-0 bottom-0 flexCenter text-2xl font-semibold text-[#F65160]">
                {sickLeaveLimit - (summary?.sick_leave || 0)}
              </span>
            </div>
            <h4 className="mt-3 mb-1 font-semibold text-gray-800">
              Sick Leave
            </h4>
            <p className="text-xs text-gray-400 font-medium">
              {sickLeaveLimit - (summary?.sick_leave || 0)}/{sickLeaveLimit}{" "}
              days available
            </p>
          </div>
        </div>
        <div className="p-6 rounded-3xl bg-white">
          <div className="flex flex-col">
            <div className="flex items-center w-fit relative justify-start">
              <Progress
                size={62}
                currentValue={remoteWorkLimit - (summary?.remote_work || 0)}
                target={remoteWorkLimit}
                DefaultPathColor="#6D5DD3"
              />
              <span className="absolute w-fit h-fit m-auto top-0 left-0 right-0 bottom-0 flexCenter text-2xl font-semibold text-[#6D5DD3]">
                {remoteWorkLimit - (summary?.remote_work || 0)}
              </span>
            </div>
            <h4 className="mt-3 mb-1 font-semibold text-gray-800">
              Work Remotely
            </h4>
            <p className="text-xs text-gray-400 font-medium">
              {remoteWorkLimit - (summary?.remote_work || 0)}/{remoteWorkLimit}{" "}
              days available
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-6 rounded-3xl bg-white">
          <h4 className="font-semibold text-gray-800">Unpaid Leave</h4>
          <p className="text-xs text-gray-400 font-medium mt-1">
            {unpaidLimit == null
              ? `${summary?.unpaid_leave || 0} days used, no limit`
              : `${Math.max(0, unpaidLimit - (summary?.unpaid_leave || 0))}/${unpaidLimit} days available`}
          </p>
        </div>
        <div className="p-6 rounded-3xl bg-white">
          <h4 className="font-semibold text-gray-800">On Duty</h4>
          <p className="text-xs text-gray-400 font-medium mt-1">
            {summary?.on_duty || 0} days this year, counted as work
          </p>
        </div>
        <div className="p-6 rounded-3xl bg-white">
          <h4 className="font-semibold text-gray-800">Comp-Off</h4>
          <p className="text-xs text-gray-400 font-medium mt-1">
            {summary?.comp_off || 0} days this year, paid, for days worked
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-bold mb-3 text-gray-800">
          My Vacation Requests
        </h3>
        <div className="space-y-3">
          {vacations && vacations.length > 0 ? (
            vacations.map((vacation) => (
              <LeaveCard
                key={vacation._id}
                request={{
                  id: vacation._id,
                  type: vacation.type,
                  compOffFor: vacation.compOffFor,
                  status: vacation.status,
                  startDate: vacation.startDate,
                  endDate: vacation.endDate,
                  duration: vacation.durationDays,
                  reason: vacation.reason,
                  project: vacation.project?.name,
                  createdAt: vacation.createdAt,
                  decidedAt: vacation.decidedAt,
                  approvedBy:
                    vacation.approvedByName ||
                    (vacation.approvedBy
                      ? `${vacation.approvedBy.firstName || ""} ${vacation.approvedBy.lastName || ""}`.trim()
                      : null),
                }}
              />
            ))
          ) : (
            <div className="bg-white h-32 flexCenter rounded-3xl p-6 text-center text-gray-500">
              No vacation requests found
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeSettings;
