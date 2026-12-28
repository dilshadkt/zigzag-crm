import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useEmployeesTodayStatus, useTodayTasks } from "../../api/hooks/dashboard";
import {
  FaCheckCircle,
  FaClock,
  FaReply,
  FaForward,
  FaExclamationCircle,
  FaMicrophone,
  FaTasks,
  FaBuilding,
} from "react-icons/fa";
import Modal from "../shared/modal";
import RecurringBadge, { isRecurringItem } from "../shared/RecurringBadge";

const NO_DEPARTMENT = "none";

const TABS = [
  { key: "pending", label: "Pending", icon: FaClock, tone: "text-amber-600", dot: "bg-amber-500", ring: "ring-amber-300" },
  { key: "carried", label: "Carried forward", icon: FaForward, tone: "text-violet-600", dot: "bg-violet-500", ring: "ring-violet-300" },
  { key: "rework", label: "Rework", icon: FaReply, tone: "text-red-600", dot: "bg-red-500", ring: "ring-red-300" },
  { key: "completed", label: "Completed", icon: FaCheckCircle, tone: "text-emerald-600", dot: "bg-emerald-500", ring: "ring-emerald-300" },
];

const idOf = (value) => String(value?._id || value || "");
const fullName = (user) =>
  user?.name || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Unnamed";

const formatTime = (value) =>
  value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

// Due dates are stored as full dates; only show a clock time when one was set.
const formatDue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const hasTime = date.getHours() !== 0 || date.getMinutes() !== 0;
  const isToday = date.toDateString() === new Date().toDateString();
  const day = isToday ? "today" : date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
  return hasTime ? `${day}, ${formatTime(date)}` : day;
};

const TeamTodayOverview = () => {
  const [department, setDepartment] = useState("all");
  const [employeeId, setEmployeeId] = useState("");
  const [tab, setTab] = useState("pending");
  const [isIdleOpen, setIsIdleOpen] = useState(false);

  const { data: statusData, isLoading: statusLoading } = useEmployeesTodayStatus();
  const { data: taskData, isLoading: tasksLoading } = useTodayTasks("");
  const isLoading = statusLoading || tasksLoading;

  const employees = useMemo(() => statusData?.data || [], [statusData]);

  const deptKeyOf = (emp) => emp?.department?._id || NO_DEPARTMENT;

  const deptByEmployee = useMemo(() => {
    const map = new Map();
    employees.forEach((emp) => map.set(String(emp._id), deptKeyOf(emp)));
    return map;
  }, [employees]);

  const departments = useMemo(() => {
    const map = new Map();
    employees.forEach((emp) => {
      const key = deptKeyOf(emp);
      if (!map.has(key)) map.set(key, { key, name: emp.department?.name || "No department" });
    });
    return [...map.values()].sort((a, b) => {
      if (a.key === NO_DEPARTMENT) return 1;
      if (b.key === NO_DEPARTMENT) return -1;
      return a.name.localeCompare(b.name);
    });
  }, [employees]);

  // Everything for today, in the four groups the tabs show.
  const groups = useMemo(() => {
    const byDue = (a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0);
    const byDone = (a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0);
    return {
      pending: [...(taskData?.subTasks || [])].sort(byDue),
      carried: [...(taskData?.carried || [])].sort(byDue),
      rework: [...(taskData?.reworkTasks || []), ...(taskData?.reworkSubTasks || [])].sort(byDue),
      completed: [...(taskData?.completedSubTasks || [])].sort(byDone),
    };
  }, [taskData]);

  const departmentsOf = (item) =>
    new Set((item.assignedTo || []).map((user) => deptByEmployee.get(idOf(user)) || NO_DEPARTMENT));

  const matchesEmployee = (item) =>
    !employeeId || (item.assignedTo || []).some((user) => idOf(user) === employeeId);
  const matchesDepartment = (item, dept) => dept === "all" || departmentsOf(item).has(dept);

  const scoped = useMemo(() => {
    const result = {};
    TABS.forEach(({ key }) => {
      result[key] = groups[key].filter(
        (item) => matchesDepartment(item, department) && matchesEmployee(item)
      );
    });
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, department, employeeId, deptByEmployee]);

  // Moved from today to a later date during today. Listed for information only,
  // never part of the counts or the percentage.
  const movedOff = (taskData?.movedOff || []).filter(
    (item) => matchesDepartment(item, department) && matchesEmployee(item)
  );

  // Per-department totals, ignoring the department/employee filter so the side
  // panel always shows the whole company.
  const deptStats = useMemo(() => {
    const stats = new Map();
    const blank = () => ({ pending: 0, carried: 0, rework: 0, completed: 0 });
    stats.set("all", blank());
    departments.forEach((d) => stats.set(d.key, blank()));
    TABS.forEach(({ key }) => {
      groups[key].forEach((item) => {
        stats.get("all")[key] += 1;
        departmentsOf(item).forEach((dept) => {
          if (stats.has(dept)) stats.get(dept)[key] += 1;
        });
      });
    });
    return stats;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, departments, deptByEmployee]);

  // Per-employee counts (within the chosen department) for the side panel.
  const employeeRows = useMemo(() => {
    const counts = new Map();
    TABS.forEach(({ key }) => {
      groups[key].forEach((item) => {
        (item.assignedTo || []).forEach((user) => {
          const id = idOf(user);
          if (!counts.has(id)) counts.set(id, { pending: 0, carried: 0, rework: 0, completed: 0 });
          counts.get(id)[key] += 1;
        });
      });
    });
    return employees
      .map((emp) => {
        const c = counts.get(String(emp._id)) || { pending: 0, carried: 0, rework: 0, completed: 0 };
        return { emp, ...c, open: c.pending + c.carried + c.rework };
      })
      .sort((a, b) => b.open - a.open || b.completed - a.completed);
  }, [employees, groups]);

  const visibleEmployees = employeeRows.filter(
    ({ emp }) => department === "all" || deptKeyOf(emp) === department
  );
  const idleEmployees = employeeRows.filter((row) => row.open === 0 && row.completed === 0);

  const totals = {
    pending: scoped.pending.length,
    carried: scoped.carried.length,
    rework: scoped.rework.length,
    completed: scoped.completed.length,
  };
  const open = totals.pending + totals.carried + totals.rework;
  const total = open + totals.completed;
  const percent = total ? Math.round((totals.completed / total) * 100) : 0;

  const pickDepartment = (key) => {
    setDepartment(key);
    setEmployeeId("");
  };

  const activeTab = TABS.find((t) => t.key === tab);
  const list = scoped[tab];

  return (
    <>
      <div className="bg-white rounded-[24px] p-4 md:p-5 flex flex-col min-h-[460px] md:h-[550px]">
        {/* Header */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-base text-[#0A1629]">Team Today Overview</h3>
            <p className="text-[11px] text-gray-400">
              Pending, carried forward, rework and completed work in one place
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <FilterSelect
              value={department}
              onChange={pickDepartment}
              label="All departments"
              allValue="all"
              options={departments.map((d) => ({ value: d.key, label: d.name }))}
            />
            <FilterSelect
              value={employeeId}
              onChange={setEmployeeId}
              label="All employees"
              allValue=""
              options={employees
                .filter((emp) => department === "all" || deptKeyOf(emp) === department)
                .map((emp) => ({ value: String(emp._id), label: fullName(emp) }))}
            />
          </div>
        </div>

        {/* Summary tiles double as tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">
          {TABS.map(({ key, label, icon: Icon, tone, ring }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`text-left rounded-2xl px-3 py-2 bg-[#F4F9FD] hover:bg-[#E6EDF5] transition-colors ${
                tab === key ? `ring-2 ${ring} bg-white` : ""
              }`}
            >
              <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${tone}`}>
                <Icon className="text-[10px]" /> {label}
              </div>
              <div className="text-xl font-bold text-[#0A1629] leading-tight">
                {isLoading ? "–" : totals[key]}
              </div>
            </button>
          ))}
        </div>

        {/* Overall progress for the current filter */}
        <div className="flex items-center gap-3 mb-3 px-1">
          <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${percent}%` }} />
          </div>
          <span className="text-[11px] text-gray-500 whitespace-nowrap">
            {totals.completed} of {total} done · {percent}%
          </span>
        </div>

        <div className="flex gap-3 flex-1 min-h-0">
          {/* Departments and people */}
          <div className="hidden lg:flex flex-col w-[270px] shrink-0 bg-[#F4F9FD] rounded-2xl p-2.5 min-h-0">
            <div className="overflow-y-auto flex-1 pr-1 space-y-1 scrollbar-thin scrollbar-thumb-slate-200">
              <DepartmentRow
                name="All departments"
                stats={deptStats.get("all")}
                active={department === "all"}
                onClick={() => pickDepartment("all")}
              />
              {departments.map((d) => (
                <React.Fragment key={d.key}>
                  <DepartmentRow
                    name={d.name}
                    stats={deptStats.get(d.key)}
                    active={department === d.key}
                    onClick={() => pickDepartment(d.key)}
                  />
                  {department === d.key && (
                    <div className="ml-3 pl-2 border-l border-slate-200 space-y-0.5 pb-1">
                      {visibleEmployees.map(({ emp, open: left, completed }) => (
                        <button
                          key={emp._id}
                          type="button"
                          onClick={() => setEmployeeId(employeeId === String(emp._id) ? "" : String(emp._id))}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-xl text-left transition-colors ${
                            employeeId === String(emp._id) ? "bg-white shadow-sm" : "hover:bg-white/70"
                          }`}
                        >
                          <Avatar user={emp} size="w-6 h-6" fontSize="text-[9px]" />
                          <span className="flex-1 min-w-0 text-[11px] font-medium text-gray-700 truncate">
                            {fullName(emp)}
                          </span>
                          <span className="text-[10px] font-bold text-emerald-600">{completed}</span>
                          <span className="text-[10px] text-gray-300">/</span>
                          <span className={`text-[10px] font-bold ${left ? "text-amber-600" : "text-slate-400"}`}>
                            {left}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </React.Fragment>
              ))}
              {!isLoading && departments.length === 0 && (
                <p className="text-[11px] text-gray-400 text-center py-6">No employees yet</p>
              )}
            </div>
            <p className="text-[10px] text-gray-400 px-1 pt-2">Done / left, per person</p>
          </div>

          {/* Task list for the chosen tab */}
          <div className="flex-1 min-w-0 flex flex-col bg-[#F4F9FD] rounded-2xl p-3 min-h-[240px] md:min-h-0">
            <div className="flex items-center gap-2 mb-2 px-1">
              <span className={`w-2 h-2 rounded-full ${activeTab.dot}`} />
              <h4 className="font-semibold text-[12px] text-[#0A1629]">
                {activeTab.label} ({list.length})
              </h4>
              {tab === "carried" && (
                <span className="text-[10px] text-gray-400">Upcoming work pulled onto today to fill the daily limit</span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[320px] md:max-h-none scrollbar-thin scrollbar-thumb-slate-200">
              {isLoading ? (
                [1, 2, 3].map((i) => <div key={i} className="h-16 bg-white rounded-2xl animate-pulse" />)
              ) : list.length === 0 ? (
                <div className="text-center py-10 text-gray-400">
                  <FaTasks className="mx-auto text-4xl mb-2 opacity-20" />
                  <p className="text-xs">{emptyMessage[tab]}</p>
                </div>
              ) : (
                list.map((item) => <TaskCard key={`${tab}-${item._id}`} item={item} kind={tab} />)
              )}
              {!isLoading && tab === "carried" && movedOff.length > 0 && (
                <>
                  <p className="px-1 pt-2 text-[11px] font-semibold text-gray-500">
                    Moved to a later date today ({movedOff.length}) · not counted in today&apos;s work
                  </p>
                  {movedOff.map((item) => (
                    <TaskCard key={`moved-${item._id}`} item={item} kind="moved" />
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        {idleEmployees.length > 0 && (
          <button
            type="button"
            onClick={() => setIsIdleOpen(true)}
            className="mt-3 px-1 flex items-center gap-2 text-[10px] text-gray-400 hover:text-blue-500 transition-colors w-fit"
          >
            <FaExclamationCircle />
            <span>{idleEmployees.length} employees have no tasks assigned for today</span>
          </button>
        )}
      </div>

      <Modal isOpen={isIdleOpen} onClose={() => setIsIdleOpen(false)} title="Unassigned Employees" maxWidth="sm:max-w-md">
        <div className="p-2">
          <p className="text-sm text-gray-500 mb-4">The following employees have no tasks for today:</p>
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200">
            {idleEmployees.map(({ emp }) => (
              <div key={emp._id} className="flex items-center gap-3 p-3 bg-[#F4F9FD] rounded-2xl">
                <Avatar user={emp} size="w-10 h-10" fontSize="text-sm" />
                <div>
                  <div className="font-medium text-gray-700 text-sm">{fullName(emp)}</div>
                  <div className="text-xs text-gray-500 capitalize">
                    {emp.department?.name ? `${emp.department.name} · ` : ""}
                    {emp.position?.replace("-", " ") || "Employee"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </>
  );
};

const emptyMessage = {
  pending: "Nothing pending for today",
  carried: "No upcoming work carried onto today",
  rework: "No rework returned today",
  completed: "No tasks completed today yet",
};

const FilterSelect = ({ value, onChange, label, allValue, options }) => (
  <div className="relative sm:min-w-[170px]">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-[#F4F9FD] text-[#0A1629] text-xs rounded-full pl-4 pr-8 py-2 appearance-none cursor-pointer hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-200"
    >
      <option value={allValue}>{label}</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-400">
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  </div>
);

const DepartmentRow = ({ name, stats, active, onClick }) => {
  const open = stats.pending + stats.carried + stats.rework;
  const total = open + stats.completed;
  const percent = total ? Math.round((stats.completed / total) * 100) : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left rounded-xl px-2.5 py-2 transition-colors ${
        active ? "bg-white shadow-sm" : "hover:bg-white/70"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 min-w-0 text-[12px] font-semibold text-[#0A1629]">
          <FaBuilding className="text-[10px] text-slate-400 shrink-0" />
          <span className="truncate">{name}</span>
        </span>
        <span className="text-[10px] text-gray-500 whitespace-nowrap">{percent}%</span>
      </div>
      <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-[10px] font-semibold">
        <span className="text-amber-600">{stats.pending} pending</span>
        {stats.carried > 0 && <span className="text-violet-600">{stats.carried} carried</span>}
        {stats.rework > 0 && <span className="text-red-600">{stats.rework} rework</span>}
        <span className="text-emerald-600 ml-auto">{stats.completed} done</span>
      </div>
    </button>
  );
};

const TaskCard = ({ item, kind }) => {
  const navigate = useNavigate();
  const isSubTask = !!item.parentTask;
  const assignees = item.assignedTo || [];
  const lastRework = item.reworkHistory?.[item.reworkHistory.length - 1];

  const open = () => {
    const projectId = item.project?._id || item.project;
    const taskId = item.parentTask?._id || item.parentTask || item._id;
    navigate(projectId ? `/projects/${projectId}/${taskId}` : `/tasks/${taskId}`);
  };

  let footer;
  if (kind === "completed") {
    footer = (
      <span className="text-[10px] text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded-full">
        Completed at {formatTime(item.completedAt)}
      </span>
    );
  } else if (kind === "rework") {
    footer = (
      <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full uppercase tracking-tighter">
        Needs rework
      </span>
    );
  } else {
    const due = formatDue(kind === "carried" ? item.originalDueDate || item.dueDate : item.dueDate);
    footer = (
      <span className="flex items-center gap-1.5">
        {due && (
          <span className="text-[10px] text-gray-500 bg-white px-2 py-0.5 rounded-full">Due {due}</span>
        )}
        <span
          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
            item.priority === "high"
              ? "bg-red-50 text-red-500"
              : item.priority === "medium"
                ? "bg-blue-50 text-blue-500"
                : "bg-gray-50 text-gray-500"
          }`}
        >
          {item.priority || "Normal"} priority
        </span>
      </span>
    );
  }

  return (
    <div
      onClick={open}
      className="bg-white p-3 rounded-2xl cursor-pointer hover:shadow-sm hover:bg-[#FBFDFF] transition group"
    >
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                isSubTask ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"
              }`}
            >
              {isSubTask ? "Subtask" : "Task"}
            </span>
            <span className="text-[10px] text-gray-400 truncate max-w-[160px]">
              {item.project?.name || "No Project"}
            </span>
            {isRecurringItem(item) && <RecurringBadge />}
            {kind === "carried" && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-violet-100 text-violet-600">
                Carried forward
              </span>
            )}
          </div>
          <h5
            className={`font-medium text-sm truncate group-hover:text-blue-600 transition-colors ${
              kind === "completed" ? "text-gray-500 line-through" : "text-gray-800"
            }`}
          >
            {item.title}
          </h5>
          {kind === "rework" && lastRework && (
            <p className="text-[11px] text-red-500 mt-1 italic line-clamp-1 flex items-center gap-1">
              <span>Reason: {lastRework.reason || "Generic rework"}</span>
              {lastRework.voiceNoteUrl && <FaMicrophone className="w-2.5 h-2.5 shrink-0 text-red-400" />}
            </p>
          )}
        </div>
        <div className="flex -space-x-2 shrink-0">
          {assignees.slice(0, 2).map((user, idx) => (
            <Avatar key={user._id || idx} user={user} />
          ))}
          {assignees.length > 2 && (
            <div className="w-7 h-7 rounded-full border-2 border-white bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-500">
              +{assignees.length - 2}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] text-gray-500 truncate">
          {assignees[0] ? fullName(assignees[0]) : ""}
        </span>
        {footer}
      </div>
    </div>
  );
};

const Avatar = ({ user, size = "w-7 h-7", fontSize = "text-[10px]" }) => {
  const name = fullName(user);
  return user?.profileImage ? (
    <img
      src={user.profileImage}
      alt={name}
      title={name}
      className={`${size} rounded-full border-2 border-white object-cover shadow-sm`}
    />
  ) : (
    <div
      title={name}
      className={`${size} rounded-full border-2 border-white bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center ${fontSize} font-bold text-white uppercase shadow-sm`}
    >
      {name.charAt(0)}
    </div>
  );
};

export default TeamTodayOverview;
