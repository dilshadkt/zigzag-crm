import React, { useState, useEffect } from "react";
import {
  FiShield,
  FiLock,
  FiSmartphone,
  FiActivity,
  FiEye,
  FiEyeOff,
  FiUsers,
  FiCheck,
  FiX,
  FiAlertCircle,
  FiLifeBuoy,
  FiCheckSquare,
  FiFolder,
  FiMap,
  FiClock,
  FiTarget,
  FiSettings,
  FiLayout,
  FiGrid,
  FiCalendar,
  FiMessageSquare,
  FiZap,
  FiCloud,
  FiBarChart2,
  FiFileText,
  FiChevronRight,
  FiPlus,
  FiVideo,
  FiPhone,
  FiDollarSign,
  FiCreditCard,
  FiBookOpen,
  FiUserPlus,
  FiGlobe
} from "react-icons/fi";
import { MdSecurity, MdHistory, MdDevices, MdEdit } from "react-icons/md";
import { AiOutlineSafety } from "react-icons/ai";
import { toast } from "react-hot-toast";
import { useAuth } from "../../../hooks/useAuth";
import { useGetPositions, useUpdatePermissions } from "../../../api/hooks";
import { verifyCurrentPassword, changePassword } from "../../../api/service";
import ModalLayout from "../../../components/shared/modal";
import AddPosition from "../../../components/settings/positions/addPosition";
import AccountsAccessGrid from "../../../components/settings/positions/accountsAccessGrid";
import {
  accountsGrid,
  countAccounts,
  presetGrid,
  storedAccounts,
} from "../../../features/accounts/permissions";
import AcademyTabsGrid from "../../../components/settings/positions/academyTabsGrid";
import {
  TAB_FLAGS as ACADEMY_TAB_FLAGS,
  countAcademy,
  granularAcademy,
  normalizeAcademy,
} from "../../../features/academy/permissions";

// Permission definitions organized by category
const PERMISSION_CATEGORIES = {
  tasks: {
    label: "Task Management",
    icon: <FiCheckSquare />,
    permissions: [
      { key: "create", label: "Create Task", description: "Can create new tasks" },
      { key: "edit", label: "Edit Task", description: "Can edit existing tasks" },
      { key: "delete", label: "Delete Task", description: "Can delete tasks" },
      { key: "view", label: "View Task", description: "Can view task details" },
      { key: "viewAll", label: "View All Tasks", description: "Can view all company tasks" },
      { key: "assign", label: "Assign Task", description: "Can assign tasks to team members" },
      { key: "changeStatus", label: "Change Status", description: "Can change task status" },
      { key: "viewOverview", label: "View Overview", description: "Can view task overview details" },
      { key: "viewLead", label: "View Lead", description: "Can view task lead details" },
      { key: "editLead", label: "Edit Lead", description: "Can edit task lead details" },
      { key: "viewCampaign", label: "View Campaign", description: "Can view task campaign details" },
      { key: "viewSettings", label: "View Settings", description: "Can view task settings" },
    ],
  },
  projects: {
    label: "Project Management",
    icon: <FiFolder />,
    permissions: [
      { key: "create", label: "Create Project", description: "Can create new projects" },
      { key: "edit", label: "Edit Project", description: "Can edit project details" },
      { key: "delete", label: "Delete Project", description: "Can delete projects" },
      { key: "view", label: "View Project", description: "Can view project details" },
      { key: "manageTeam", label: "Manage Team", description: "Can add/remove team members" },
    ],
  },
  employees: {
    label: "Employee Management",
    icon: <FiUsers />,
    permissions: [
      { key: "create", label: "Add Employee", description: "Can add new employees" },
      { key: "edit", label: "Edit Employee", description: "Can edit employee details" },
      { key: "delete", label: "Remove Employee", description: "Can remove employees" },
      { key: "view", label: "View Employee", description: "Can view employee details" },
      { key: "viewSalary", label: "View Salary", description: "Can view employee salary" },
    ],
  },
  vacations: {
    label: "Leave Reports",
    icon: <FiMap />,
    permissions: [
      { key: "approve", label: "Approve / Reject Leave", description: "Can approve, reject and cancel leave requests (also covers the Reject option)" },
      { key: "reject", label: "Reject Leave", description: "Kept for older settings; rejecting is controlled by Approve / Reject Leave" },
      { key: "view", label: "View Everyone's Leave", description: "Can see all employees' leave requests and the leave calendar, not only their own" },
      { key: "create", label: "Request Leave", description: "Can request leave (and use the Add Request button)" },
      { key: "edit", label: "Edit Leave Requests", description: "Can change the dates or type of other people's leave requests" },
    ],
  },
  meetings: {
    label: "Meetings",
    icon: <FiVideo />,
    permissions: [
      { key: "schedule", label: "Schedule Meetings", description: "Can schedule meetings, add a Google Meet link, and report who attended" },
    ],
  },
  dailyReports: {
    label: "Daily Reports",
    icon: <FiFileText />,
    permissions: [
      { key: "manage", label: "Management", description: "Can see and answer the daily reports of every department, and gets what department heads pass up. Heads do not need this for their own department" },
    ],
  },
  kpi: {
    label: "KPI",
    icon: <FiCheckSquare />,
    permissions: [
      { key: "configure", label: "Set up", description: "Can make KPIs, position templates and employee allocations. Someone else approves them" },
      { key: "reviewAll", label: "Review everyone", description: "Can review every employee's month (HR, AGM). Heads do not need this for their own department" },
      { key: "calibrate", label: "Calibrate", description: "Checks sent reviews before they are approved" },
      { key: "adjust", label: "Propose adjustments", description: "Can propose manual points and KPI corrections, for their own department or for everyone with Review everyone. Never for themselves" },
      { key: "approve", label: "Approve", description: "Approves setup, adjustments and monthly results, answers appeals, and changes KPI settings" },
    ],
  },
  incentives: {
    label: "Incentives",
    icon: <FiCreditCard />,
    permissions: [
      { key: "configure", label: "Set up rules", description: "Can write commission rules and choose who made each sale. An admin approves the rules" },
      { key: "reconcile", label: "Check payments (accountant)", description: "Marks payments as cleared, records refunds, sees the company's profit and sends the month for review" },
      { key: "review", label: "Review the month (HR)", description: "Sees everyone's incentive, answers staff questions and sends the month to the admin. Does not see the profit" },
    ],
  },
  attendance: {
    label: "Attendance Management",
    icon: <FiClock />,
    permissions: [
      { key: "view", label: "View Attendance", description: "Can view attendance records" },
      { key: "create", label: "Add Sessions", description: "Can add missing attendance sessions from the HR Dashboard" },
      { key: "edit", label: "Edit Sessions", description: "Can edit attendance sessions and review time-change requests from the HR Dashboard" },
      { key: "delete", label: "Delete Sessions", description: "Can delete attendance sessions from the HR Dashboard" },
      { key: "approve", label: "Approve Attendance", description: "Can approve attendance" },
      { key: "export", label: "Export Attendance", description: "Can export attendance reports" },
    ],
  },
  leads: {
    label: "Lead Management",
    icon: <FiTarget />,
    permissions: [
      { key: "create", label: "Create Lead", description: "Can create new leads" },
      { key: "edit", label: "Edit Lead", description: "Can edit existing leads" },
      { key: "delete", label: "Delete Lead", description: "Can delete leads" },
      { key: "view", label: "View Lead", description: "Can view lead details" },
      { key: "viewAll", label: "View All Leads", description: "Can view all company leads" },
      { key: "assign", label: "Assign Lead", description: "Can assign leads to team members" },
      { key: "changeStatus", label: "Change Status", description: "Can change lead status" },
    ],
  },
  tickets: {
    label: "Issues & Complaints",
    icon: <FiAlertCircle />,
    permissions: [
      { key: "create", label: "Raise Ticket", description: "Can raise issues and complaints" },
      { key: "edit", label: "Edit Ticket", description: "Can edit ticket details" },
      { key: "delete", label: "Delete Ticket", description: "Can delete tickets" },
      { key: "view", label: "View Tickets", description: "Can open issues assigned to them or that mention them" },
      { key: "viewAll", label: "View All Tickets", description: "Can view every issue in the company" },
      { key: "assign", label: "Assign Ticket", description: "Can assign tickets to employees" },
      { key: "changeStatus", label: "Change Status", description: "Can update ticket status" },
    ],
  },
  academy: {
    label: "Academy",
    icon: <FiBookOpen />,
    permissions: [
      // What each role can SEE is chosen per tab above these (AcademyTabsGrid);
      // each action below also opens the tab it works on
      { key: "manageStudents", label: "Manage Students", description: "Can add and edit students, convert academy leads into students, enroll them, change status and reset portal passwords. Opens the Students tab" },
      { key: "manageCourses", label: "Manage Courses & Batches", description: "Can create and edit courses, syllabus and batches, assign module faculty and choose the academy lead clients. Opens the Courses & Batches and Settings tabs" },
      { key: "manageFees", label: "Manage Fees", description: "Can set fee plans and record or remove payments. Opens the Fees tab" },
      { key: "manageTasks", label: "Manage Tasks", description: "Can create tasks for batches and review student submissions. Opens the Tasks tab" },
      { key: "markAttendance", label: "Mark Attendance", description: "Can mark class attendance for batches and tick syllabus topics as completed. Opens the Attendance and Courses & Batches tabs" },
      { key: "issueCertificates", label: "Issue Certificates", description: "Can upload and remove student certificates. Opens the Certificates tab" },
      { key: "manageExams", label: "Manage Exams", description: "Can create and schedule exams and online tests, enter any marks, verify and publish results, schedule re-exams and set the grade scale. Opens the Exams tab" },
      { key: "enterMarks", label: "Enter Marks", description: "Can enter marks, grades and remarks only for exams where they are the evaluator. Opens the Exams tab" },
      { key: "delete", label: "Delete Records", description: "Can delete students and enrollments for good" },
    ],
  },
  hr: {
    label: "HR",
    icon: <FiUserPlus />,
    permissions: [
      { key: "view", label: "View HR", description: "Can see job openings, candidates, interviews, interns, exits, and who has acknowledged each policy or notice" },
      { key: "manageJobs", label: "Manage Jobs", description: "Can add, edit and close job openings, with their interview rounds and marking points" },
      { key: "manageCandidates", label: "Manage Candidates", description: "Can add and edit candidates, upload resumes, move them between hiring stages, reject them and send the details form link" },
      { key: "scheduleInterviews", label: "Schedule Interviews", description: "Can book, reschedule and cancel interviews and choose the interviewers. Interviewers can always mark their own interviews" },
      { key: "makeOffer", label: "Make Offers", description: "Can record job offers (salary or stipend, joining date, offer letter) and whether they were accepted" },
      { key: "convert", label: "Convert to Staff", description: "Can create a staff login from a hired candidate" },
      { key: "manageInterns", label: "Manage Interns", description: "Can extend internships and make interns permanent staff" },
      { key: "manageExits", label: "Manage Exits", description: "Can record resignations and terminations, run the exit checklist and finish the exit" },
      { key: "manageLifecycle", label: "Manage Employee Lifecycle", description: "Can run onboarding checklists, book and approve reviews, set development goals and reporting managers, and read private HR notes. View HR shows the lifecycle without the private notes" },
      { key: "managePolicies", label: "Manage Policies & Notices", description: "Can upload policies and notices (privacy policy, office notices…), publish them to staff, send reminders and archive them. View HR shows who has acknowledged. Every staff member can always read and acknowledge the ones meant for them" },
    ],
  },
  support: {
    label: "CRM Support",
    icon: <FiLifeBuoy />,
    permissions: [
      { key: "manage", label: "Support Team", description: "Handles CRM bug reports and feature requests: gets notified of new ones, changes their status, sees private reports and technical details. Everyone can raise, vote and reply without this" },
    ],
  },
  website: {
    label: "Websites",
    icon: <FiGlobe />,
    permissions: [
      { key: "view", label: "View Website Content", description: "Can see the content of the connected websites" },
      { key: "manageContent", label: "Manage Content", description: "Can add and edit blogs, pages, photos and other website content. Changes appear on the live websites" },
      { key: "delete", label: "Delete Content", description: "Can remove content from the websites for good" },
    ],
  },
  settings: {
    label: "Settings & Configuration",
    icon: <FiSettings />,
    permissions: [
      { key: "manageAccount", label: "Account Access", description: "Can manage personal profile and account settings" },
      { key: "manageCompany", label: "Company Settings", description: "Can manage general company profile and details" },
      { key: "managePositions", label: "Position Management", description: "Can manage employee positions and role definitions" },
      { key: "manageTaskFlows", label: "Workflow Management", description: "Can manage task statuses and company workflows" },
      { key: "manageSecurity", label: "Security Hub", description: "Can manage system roles, permissions, and security policies" },
      { key: "manageMaster", label: "Master Data", description: "Can manage system-level master configuration and data" },
    ],
  },
  dashboard: {
    label: "Dashboard Features",
    icon: <FiActivity />,
    permissions: [
      { key: "viewDailyChecklist", label: "View Daily Checklist", description: "Can view the daily checklist drawer on dashboard" },
      { key: "viewAllChecklistData", label: "View All Checklist Data", description: "Can view all checklist data in the daily checklist drawer" },
      { key: "viewCampaignDetails", label: "View Campaign Details", description: "Can view campaign details and analytics on dashboard" },
      { key: "viewMonthlyRanking", label: "View Monthly Ranking", description: "Can open the Monthly tab of Top Performers and the Leaderboard. Everyone else sees Daily and Weekly points only" },
    ],
  },
  departmentDashboard: {
    label: "Department Dashboard",
    icon: <FiUsers />,
    permissions: [
      { key: "viewAll", label: "View All Departments", description: "Can view all department dashboards across the company" },
      { key: "closeConflicts", label: "Close Conflicts", description: "Can resolve and close department leave conflicts" },
    ],
  },
};

// Each page is named exactly as it appears in the sidebar / page header, and `path`
// is its address, so what you tick here matches what the person sees.
const MODULES = [
  { id: "dashboard", type: "system", label: "Main Dashboard", path: "/", icon: <FiActivity />, desc: "Home dashboard (Dashboard › Main Dashboard). Always visible; the options below control its extra features.", permissionKey: "dashboard" },
  { id: "department-dashboard", type: "route", label: "Department Dashboard", path: "/department-dashboard", icon: <FiUsers />, desc: "Dashboard › Department Dashboard. Department overview and leave conflicts.", permissionKey: "departmentDashboard" },
  { id: "projects", type: "route", label: "Clients", path: "/projects", icon: <FiLayout />, desc: "Clients page: client projects and their tasks.", permissionKey: "projects" },
  { id: "accounts", type: "route", label: "Accounts", path: "/accounts", icon: <FiDollarSign />, desc: "Choose which Accounts tabs this role can open, and what it can do on each.", permissionKey: "accounts" },
  { id: "academy", type: "route", label: "Academy", path: "/academy", icon: <FiBookOpen />, desc: "Students who joined a course, with batches, fees, tasks, class attendance and certificates. Students use their own portal at /student.", permissionKey: "academy" },
  { id: "hr", type: "route", label: "HR", path: "/hr", icon: <FiUserPlus />, desc: "Hiring (job openings, candidates, interviews and marks, offers), interns and staff exits.", permissionKey: "hr" },
  { id: "website", type: "route", label: "Websites", path: "/website", icon: <FiGlobe />, desc: "Content of the public websites: blogs, pages, gallery, testimonials and more. Websites are connected in Settings > Integration.", permissionKey: "website" },
  { id: "my-payslips", type: "route", label: "My Payslips", path: "/my-payslips", icon: <FiCreditCard />, desc: "Lets people open and download their own payslips. Only approved payslips are shown, and only their own.", permissionKey: null },
  { id: "tickets", type: "route", label: "Issues", path: "/tickets", icon: <FiAlertCircle />, desc: "Issues page: raise and track issues and complaints.", permissionKey: "tickets" },
  { id: "board", type: "route", label: "Board", path: "/board", icon: <FiGrid />, desc: "Board page: tasks as cards. The options below are the task permissions used across the app.", permissionKey: "tasks" },
  { id: "calendar", type: "route", label: "Calendar", path: "/calender", icon: <FiCalendar />, desc: "Calendar page: task and event schedule.", permissionKey: null },
  { id: "vacations", type: "route", label: "Leave Reports", path: "/vacations", icon: <FiMap />, desc: "Leave Reports page: request leave (casual, sick, unpaid, remote work) and review requests.", permissionKey: "vacations" },
  { id: "employees", type: "route", label: "Employees", path: "/employees", icon: <FiUsers />, desc: "Employees page: employee list and profiles.", permissionKey: "employees" },
  { id: "messenger", type: "route", label: "Messenger", path: "/messenger", icon: <FiMessageSquare />, desc: "Messenger page: internal chat.", permissionKey: null },
  { id: "leads", type: "route", label: "Leads", path: "/leads", icon: <FiTarget />, desc: "Leads page: lead tracking and pipeline.", permissionKey: "leads" },
  { id: "my-calls", type: "route", label: "My Calls", path: "/my-calls", icon: <FiPhone />, desc: "My Calls page: telecaller desk for assigned leads and follow-ups.", permissionKey: null },
  { id: "lead-dashboard", type: "route", label: "Lead Dashboard", path: "/lead-dashboard", icon: <FiBarChart2 />, desc: "Dashboard › Lead Dashboard. Sales and lead performance.", permissionKey: null },
  { id: "leaderboard", type: "route", label: "Leaderboard", path: "/leaderboard", icon: <FiBarChart2 />, desc: "Dashboard › Leaderboard. Performance ranking.", permissionKey: null },
  { id: "hr-dashboard", type: "route", label: "HR Dashboard", path: "/hr-dashboard", icon: <FiUsers />, desc: "Dashboard › HR Dashboard. Workforce and attendance analytics. Also lets the person see and decide on everyone's leave requests.", permissionKey: "attendance" },
  { id: "digital-dashboard", type: "route", label: "Digital & Social Dashboard", path: "/digital-dashboard", icon: <FiBarChart2 />, desc: "Dashboard › Digital & Social Dashboard. Ad performance, social media and marketer KPIs.", permissionKey: null },
  { id: "campaigns", type: "route", label: "Campaigns", path: "/campaigns", icon: <FiZap />, desc: "Campaigns page: ad campaigns and their results.", permissionKey: null },
  { id: "task-on-review", type: "route", label: "Task on Review", path: "/task-on-review", icon: <FiEye />, desc: "Task on Review page: tasks waiting for review.", permissionKey: null },
  { id: "task-on-publish", type: "route", label: "Task on Publish", path: "/task-on-publish", icon: <FiCloud />, desc: "Task on Publish page: approved tasks ready to publish.", permissionKey: null },
  { id: "client-review", type: "route", label: "Client Review", path: "/client-review", icon: <FiCheck />, desc: "Client Review page: work waiting for client feedback.", permissionKey: null },
  { id: "attendance", type: "route", label: "Attendance", path: "/attendance", icon: <FiClock />, desc: "Attendance page: work sessions and time tracking.", permissionKey: "attendance" },
  { id: "workload", type: "route", label: "Workload", path: "/workload", icon: <FiBarChart2 />, desc: "Workload page: team capacity and distribution.", permissionKey: null },
  { id: "events", type: "route", label: "Events", path: "/events", icon: <FiCalendar />, desc: "Events page: upcoming company events.", permissionKey: null },
  { id: "sticky-notes", type: "route", label: "Sticky Notes", path: "/sticky-notes", icon: <FiFileText />, desc: "Sticky Notes page: personal notes.", permissionKey: null },
  { id: "meetings", type: "system", label: "Meetings", path: "/meetings", icon: <FiVideo />, desc: "Meetings page. Always visible; the option below controls who can schedule meetings.", permissionKey: "meetings" },
  { id: "timer", type: "route", label: "Timer", path: "/timer", icon: <FiClock />, desc: "Timer page: task time logging.", permissionKey: null },
  { id: "my-journey", type: "system", label: "My Journey", path: "/my-journey", icon: <FiFileText />, desc: "Own onboarding checklist, review dates and approved feedback; department heads and reporting managers also see their team. Always visible to staff.", permissionKey: null },
  { id: "policies", type: "system", label: "Policies", path: "/policies", icon: <FiFileText />, desc: "Policies page: the HR policies and notices meant for this person, to read and acknowledge. Always visible to staff. HR manages them under HR › Policies.", permissionKey: null },
  { id: "task-requests", type: "system", label: "Task Requests", path: "/task-requests", icon: <FiCheckSquare />, desc: "Task Requests page: ask for a task for work nobody assigned yet. Always visible to staff. Requests are decided by roles with both Tasks › Create and Assign, the client's reporters and manager, and department heads.", permissionKey: null },
  { id: "daily-reports", type: "system", label: "Daily Reports", path: "/daily-reports", icon: <FiFileText />, desc: "Daily Reports page: each person's report after clocking out. Always visible to staff. Department heads answer the reports of their own department.", permissionKey: "dailyReports" },
  { id: "kpi", type: "system", label: "KPI", path: "/my-kpi", icon: <FiCheckSquare />, desc: "KPI page: a person's own monthly score, and the reviews of the people they review. Shown once KPI is set up. Department heads review their own department.", permissionKey: "kpi" },
  { id: "incentives", type: "system", label: "Incentives", path: "/incentives", icon: <FiCreditCard />, desc: "Incentives page: a person's own commission, and the monthly statement for the accountant and HR. Shown once an admin starts it. The final approval is always an admin's.", permissionKey: "incentives" },
  { id: "my-expenses", type: "system", label: "My Expenses", path: "/my-expenses", icon: <FiCreditCard />, desc: "My Expenses page: ask for an expense (transport, shoot, food...) to be paid, and follow one's own requests. Always visible to staff. Requests are decided by roles with Accounts › Expenses › Edit.", permissionKey: null },
  { id: "support", type: "system", label: "Support", path: "/support", icon: <FiLifeBuoy />, desc: "Support page (the Support button in the sidebar). Always visible: everyone can report CRM bugs, request features, vote and reply. The option below makes this role part of the support team.", permissionKey: "support" },
  { id: "settings", type: "system", label: "Settings", path: "/settings", icon: <FiSettings />, desc: "Settings page. Always visible; the options below control which settings sections the person can open.", permissionKey: "settings" },
];


const VIEWER_KEYS = ["overview", "invoices", "proposals", "parties", "items", "payments", "expenses", "purchases", "assets"].map((tab) => `${tab}View`);

const countScopes = (permissions) =>
  Object.entries(permissions || {}).reduce((total, [key, value]) => {
    if (key === "accessAdminDashboard") return total + (value ? 1 : 0);
    if (key === "accounts") return total + countAccounts(value);
    if (key === "academy") return total + countAcademy(value);
    return total + Object.values(value || {}).filter(Boolean).length;
  }, 0);

// Role Permission Editor Component
const RolePermissionEditor = ({ role, onUpdate, onClose, companyId }) => {
  const [permissions, setPermissions] = useState(role.permissions || {});
  const [allowedRoutes, setAllowedRoutes] = useState(role.allowedRoutes || []);
  const [dailyTaskLimit, setDailyTaskLimit] = useState(role.dailyTaskLimit || 10);
  const [dailyWorkHours, setDailyWorkHours] = useState(role.dailyWorkHours || 8);
  const [activeModule, setActiveModule] = useState(MODULES[0]);

  const { mutate: updatePermissions, isLoading: isSaving } =
    useUpdatePermissions(companyId);

  // Initialize permissions from role with default structure
  useEffect(() => {
    const initializePermissions = (rolePermissions) => {
      const defaultPermissions = {
        tasks: {},
        projects: {},
        employees: {},
        vacations: {},
        meetings: {},
        attendance: {},
        dailyReports: {},
        kpi: {},
        incentives: {},
        leads: {},
        tickets: {},
        support: {},
        settings: {},
        dashboard: {},
        departmentDashboard: {},
      };

      const mergedPermissions = { ...defaultPermissions };

      if (rolePermissions) {
        Object.keys(rolePermissions).forEach((category) => {
          if (mergedPermissions[category]) {
            mergedPermissions[category] = {
              ...mergedPermissions[category],
              ...rolePermissions[category],
            };
          } else {
            mergedPermissions[category] = rolePermissions[category];
          }
        });
      }

      return mergedPermissions;
    };

    setPermissions(initializePermissions(role.permissions));
  }, [role]);

  // Any Academy change turns an older "View Academy = every tab" role into
  // per-tab access, starting from what it shows today
  const editAcademy = (change) =>
    setPermissions((prev) => ({ ...prev, academy: normalizeAcademy(change(granularAcademy(prev.academy))) }));

  const toggleAcademyTab = (flag) => editAcademy((academy) => ({ ...academy, [flag]: !academy[flag] }));

  const handlePermissionToggle = (category, permissionKey) => {
    if (category === "academy") {
      editAcademy((academy) => ({ ...academy, [permissionKey]: !academy[permissionKey] }));
      return;
    }
    setPermissions((prev) => ({
      ...prev,
      [category]: {
        ...prev[category],
        [permissionKey]: !prev[category]?.[permissionKey],
      },
    }));
  };

  const setAccounts = (grid) =>
    setPermissions((prev) => ({ ...prev, accounts: storedAccounts(grid) }));

  const handleRouteToggle = (routeValue) => {
    const enabling = !allowedRoutes.includes(routeValue);
    setAllowedRoutes((prev) =>
      prev.includes(routeValue)
        ? prev.filter(r => r !== routeValue)
        : [...prev, routeValue]
    );
    // An Accounts page with no scopes only shows an error, so start with read access
    // Same for the academy: opening it with no scopes would only show an error
    // The academy starts on its Overview tab
    if (routeValue === "academy" && enabling) {
      setPermissions((prev) =>
        countAcademy(prev.academy) > 0
          ? prev
          : { ...prev, academy: normalizeAcademy({ ...(prev.academy || {}), granular: true, viewOverview: true }) }
      );
    }
    if ((routeValue === "website" || routeValue === "hr") && enabling) {
      setPermissions((prev) => {
        const anyScope = Object.values(prev[routeValue] || {}).some(Boolean);
        return anyScope ? prev : { ...prev, [routeValue]: { ...(prev[routeValue] || {}), view: true } };
      });
    }
    // Start from read access when nothing was ever chosen for Accounts
    if (routeValue === "accounts" && enabling) {
      setPermissions((prev) => {
        const untouched = !prev.accounts?.granular && countAccounts(prev.accounts) === 0;
        return untouched ? { ...prev, accounts: storedAccounts(presetGrid({ keys: VIEWER_KEYS })) } : prev;
      });
    }
  };

  const applyAccountsPreset = (preset) => {
    setAccounts(presetGrid(preset));
    setAllowedRoutes((prev) => (prev.includes("accounts") ? prev : [...prev, "accounts"]));
  };

  const handleAdminDashboardToggle = () => {
    setPermissions((prev) => ({
      ...prev,
      accessAdminDashboard: !prev.accessAdminDashboard,
    }));
  };

  const academyAll = (value) =>
    normalizeAcademy({
      granular: true,
      ...Object.fromEntries(PERMISSION_CATEGORIES.academy.permissions.map((perm) => [perm.key, value])),
      ...Object.fromEntries(ACADEMY_TAB_FLAGS.map((flag) => [flag, value])),
    });

  const handleSelectAll = (category) => {
    if (category === "academy") {
      setPermissions((prev) => ({ ...prev, academy: academyAll(true) }));
      return;
    }
    const allPermissions = {};
    PERMISSION_CATEGORIES[category].permissions.forEach((perm) => {
      allPermissions[perm.key] = true;
    });
    setPermissions((prev) => ({
      ...prev,
      [category]: allPermissions,
    }));
  };

  const handleDeselectAll = (category) => {
    if (category === "academy") {
      setPermissions((prev) => ({ ...prev, academy: academyAll(false) }));
      return;
    }
    const allPermissions = {};
    PERMISSION_CATEGORIES[category].permissions.forEach((perm) => {
      allPermissions[perm.key] = false;
    });
    setPermissions((prev) => ({
      ...prev,
      [category]: allPermissions,
    }));
  };

  const handleSave = async () => {
    updatePermissions(
      {
        positionId: role._id,
        permissions: permissions,
        allowedRoutes: allowedRoutes,
        dailyTaskLimit: Number(dailyTaskLimit),
        dailyWorkHours: Number(dailyWorkHours),
      },
      {
        onSuccess: () => {
          toast.success(`Access policy updated for ${role.name}`);
          onUpdate({
            ...role,
            permissions,
            allowedRoutes,
            dailyTaskLimit: Number(dailyTaskLimit),
            dailyWorkHours: Number(dailyWorkHours),
          });
          onClose();
        },
        onError: (error) => {
          toast.error(error?.message || error?.response?.data?.message || "Policy update failed");
        },
      }
    );
  };

  const countActivePermissions = (category) => {
    if (!category) return 0;
    if (category === "accounts") return countAccounts(permissions.accounts);
    // Academy tabs are counted on their own grid; this counts the actions
    if (category === "academy") {
      return PERMISSION_CATEGORIES.academy.permissions.filter((perm) => permissions.academy?.[perm.key]).length;
    }
    const categoryPerms = permissions[category] || {};
    return Object.values(categoryPerms).filter(Boolean).length;
  };

  const isAdminRole = role.name.toLowerCase().includes("admin") || role.name.toLowerCase() === "company-admin";

  const renderModuleScopes = () => {
    if (isAdminRole) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-amber-50/30 rounded-2xl border border-amber-100">
          <FiShield className="text-amber-500 text-4xl mb-4" />
          <h3 className="text-[14px] font-bold text-amber-900 mb-2">System Administrator</h3>
          <p className="text-[12px] text-amber-700/70 max-w-sm">
            This role has unrestricted access to all modules and system configurations. Individual scopes cannot be toggled.
          </p>
        </div>
      );
    }

    const hasAccess = activeModule.type === 'route' ? allowedRoutes.includes(activeModule.id) : true;
    const permCategory = activeModule.permissionKey ? PERMISSION_CATEGORIES[activeModule.permissionKey] : null;

    return (
      <div className="flex flex-col gap-6 animate-fadeIn">
        <div className="flex items-start justify-between bg-white border border-gray-100 p-5 rounded-2xl shadow-sm shadow-gray-200/40">
          <div className="flex gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center text-xl">
              {activeModule.icon}
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-[15px] font-extrabold text-gray-800 tracking-tight">{activeModule.label}</h3>
              <p className="text-[12px] text-gray-500 font-medium">{activeModule.desc}</p>
              <p className="text-[10px] text-gray-400 font-semibold">
                Page address: {activeModule.path}
                {activeModule.type === 'system' && " · always available to everyone"}
              </p>
            </div>
          </div>

          {activeModule.type === 'route' && (
            <label className="relative flex items-center cursor-pointer group mt-2">
              <input
                type="checkbox"
                checked={hasAccess}
                onChange={() => handleRouteToggle(activeModule.id)}
                className="sr-only peer"
              />
              <span className="mr-3 text-[11px] font-bold text-gray-400 uppercase group-hover:text-gray-600 transition-colors">
                Can open this page
              </span>
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[22px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
            </label>
          )}
        </div>

        {/* Global Admin Dashboard Toggle for Dashboard Modules */}
        {activeModule.permissionKey === "dashboard" && (
          <div className="bg-gradient-to-br from-indigo-500/5 to-purple-500/5 border border-indigo-100/50 rounded-2xl p-4 shadow-sm shadow-indigo-500/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-2.5 bg-white border border-indigo-100 rounded-xl shadow-sm">
                  <FiActivity className="text-lg text-indigo-500" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <h3 className="text-[13px] font-bold text-gray-800 tracking-tight">
                    Intelligence Dashboard Access
                  </h3>
                  <p className="text-[11px] text-gray-500 font-medium">
                    Grant entry to organization analytics and administrative control panels
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer group">
                <input
                  type="checkbox"
                  checked={permissions.accessAdminDashboard || false}
                  onChange={handleAdminDashboardToggle}
                  className="sr-only peer"
                />
                <div className="w-10 h-5.5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-indigo-500"></div>
              </label>
            </div>
          </div>
        )}

        {activeModule.id === "accounts" && (
          <AccountsAccessGrid
            grid={accountsGrid(permissions.accounts)}
            hasAccess={hasAccess}
            onChange={setAccounts}
            onPreset={applyAccountsPreset}
          />
        )}

        {activeModule.id === "academy" && (
          <AcademyTabsGrid stored={permissions.academy} hasAccess={hasAccess} onToggle={toggleAcademyTab} />
        )}

        {/* Specific Scopes */}
        {permCategory ? (
          <div className={`transition-all duration-300 ${!hasAccess && activeModule.type === 'route' ? 'opacity-40 pointer-events-none' : ''}`}>
            <div className="flex items-center justify-between mb-4 mt-2">
              <h4 className="text-[13px] font-bold text-gray-700 tracking-tight flex items-center gap-2">
                What they can do ({activeModule.label})
                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-500 text-[10px] uppercase">
                  {countActivePermissions(activeModule.permissionKey)} / {permCategory.permissions.length} Enabled
                </span>
              </h4>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectAll(activeModule.permissionKey)}
                  className="px-2.5 py-1 text-[10px] font-bold text-blue-500 hover:text-blue-600 transition-colors uppercase tracking-tight"
                >
                  Authorize All
                </button>
                <button
                  type="button"
                  onClick={() => handleDeselectAll(activeModule.permissionKey)}
                  className="px-2.5 py-1 text-[10px] font-bold text-gray-400 hover:text-gray-500 transition-colors uppercase tracking-tight"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {permCategory.permissions.map((perm) => {
                const isChecked = permissions[activeModule.permissionKey]?.[perm.key] || false;
                return (
                  <label
                    key={perm.key}
                    className={`group flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${isChecked
                        ? "border-blue-200 bg-blue-50/30 shadow-sm shadow-blue-500/5"
                        : "border-gray-100 bg-gray-50/30 hover:border-gray-200 hover:bg-white"
                      }`}
                  >
                    <div className="relative flex items-center mt-0.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handlePermissionToggle(activeModule.permissionKey, perm.key)}
                        className="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500/20 transition-all"
                      />
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className={`text-[12px] font-bold leading-none ${isChecked ? "text-gray-800" : "text-gray-600"}`}>
                        {perm.label}
                      </span>
                      <p className="text-[11px] text-gray-400 font-medium leading-snug group-hover:text-gray-500 transition-colors">
                        {perm.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        ) : activeModule.id === "accounts" ? null : (
          <div className="flex flex-col items-center justify-center py-12 px-4 border border-dashed border-gray-200 rounded-2xl bg-gray-50/30">
            <FiShield className="text-gray-300 text-3xl mb-3" />
            <p className="text-[12px] text-gray-500 font-medium text-center max-w-sm">
              This page has no separate permissions. Turn "Can open this page" on or off above.
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <ModalLayout
      isOpen={true}
      setIsOpen={onClose}
      maxWidth="sm:max-w-5xl"
      title={`Security Policy: ${role.name}`}
    >
      <div className="flex flex-col w-full h-[65vh] min-h-[500px]">
        <div className="flex flex-1 overflow-hidden gap-6 pb-4">

          {/* Sidebar */}
          <div className="w-64 shrink-0 flex flex-col border-r border-gray-100 pr-4 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 px-2 sticky top-0 bg-white py-1">
              Modules & Pages
            </div>
            <div className="flex flex-col gap-1 pb-4">
              {MODULES.map(module => {
                const isActive = activeModule.id === module.id;
                const hasAccess = module.type === 'route' ? allowedRoutes.includes(module.id) : true;

                return (
                  <button
                    key={module.id}
                    type="button"
                    onClick={() => setActiveModule(module)}
                    className={`flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-xl transition-all ${isActive
                        ? "bg-blue-50/50 text-blue-700 ring-1 ring-blue-500/10"
                        : "hover:bg-gray-50 text-gray-600"
                      }`}
                  >
                    <div className={`p-1.5 rounded-lg shrink-0 ${isActive ? "bg-blue-100/50 text-blue-600" : "bg-white border border-gray-100 text-gray-400"}`}>
                      {module.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className={`text-[12px] font-bold truncate pr-2 ${isActive ? "text-blue-800" : ""}`}>{module.label}</span>
                        {hasAccess && <FiCheck className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-blue-500" : "text-green-500"}`} />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Content Area */}
          <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin' }}>
            <div className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl shadow-sm shadow-gray-200/40">
              <div className="flex flex-col">
                <h3 className="text-[14px] font-bold text-gray-800 tracking-tight">Working Hours per Day</h3>
                <p className="text-[11px] text-gray-500 font-medium">
                  Workload is measured in time: each day&apos;s tasks are added up by their estimates and compared with these hours
                </p>
              </div>
              <input
                type="number"
                min="0.5"
                max="24"
                step="0.5"
                value={dailyWorkHours}
                onChange={(e) => setDailyWorkHours(e.target.value)}
                disabled={isAdminRole}
                data-testid="position-daily-hours"
                className="w-24 text-center border border-gray-200 rounded-lg py-1.5 text-[13px] font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-400 outline-none"
              />
            </div>
            <div className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl shadow-sm shadow-gray-200/40">
              <div className="flex flex-col">
                <h3 className="text-[14px] font-bold text-gray-800 tracking-tight">Daily Task Limit</h3>
                <p className="text-[11px] text-gray-500 font-medium">
                  Maximum recommended tasks per day for this role. A task with no time estimate counts as the working hours divided by this number
                </p>
              </div>
              <input
                type="number"
                min="1"
                value={dailyTaskLimit}
                onChange={(e) => setDailyTaskLimit(e.target.value)}
                disabled={isAdminRole}
                className="w-24 text-center border border-gray-200 rounded-lg py-1.5 text-[13px] font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-400 outline-none"
              />
            </div>
            {renderModuleScopes()}
          </div>

        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-auto shrink-0 bg-white">
          <div className="flex flex-col gap-0.5 ml-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">
              Active Configuration Capacity
            </span>
            <span className="text-[12px] font-extrabold text-blue-600">
              {allowedRoutes.length} Routes • {countScopes(permissions)} Scopes Enabled
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-[12px] font-bold text-gray-500 border border-transparent hover:bg-gray-50 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-xl text-[12px] font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50"
            >
              {isSaving ? "Syncing Policies..." : "Update Security Policy"}
            </button>
          </div>
        </div>
      </div>
    </ModalLayout>
  );
};

// Main Security Settings Component
const SecuritySettings = () => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState(null);
  const [showRoleEditor, setShowRoleEditor] = useState(false);
  const [showPositionModal, setShowPositionModal] = useState(false);

  const { companyId } = useAuth();
  const { data: positionsData, isLoading: isLoadingPositions } =
    useGetPositions(companyId);
  const positions = positionsData?.positions || [];

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) return toast.error("All credentials required");
    if (newPassword !== confirmPassword) return toast.error("Passwords do not match");
    if (newPassword.length < 8) return toast.error("Minimum 8 characters required");

    setIsChangingPassword(true);
    try {
      const verifyResult = await verifyCurrentPassword({ currentPassword });
      if (!verifyResult.success) {
        toast.error(verifyResult.message || "Incorrect current password");
        return;
      }

      const changeResult = await changePassword({ currentPassword, newPassword });
      if (changeResult.success) {
        toast.success("Identity updated successfully");
        setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      } else {
        toast.error(changeResult.message || "Credential update failed");
      }
    } catch (error) {
      toast.error("An error occurred during sync");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleToggle2FA = () => {
    setTwoFactorEnabled(!twoFactorEnabled);
    toast.success(twoFactorEnabled ? "Double-auth system deactivated" : "Layered security enabled");
  };

  const handleEditRole = (role) => {
    const isAdminRole = role.name.toLowerCase().includes("admin") || role.name.toLowerCase() === "company-admin";
    if (isAdminRole) return toast.info("Root admin privileges cannot be restricted");
    setSelectedRole(role);
    setShowRoleEditor(true);
  };

  const handleUpdateRole = () => toast.success("Module access policy synchronized");

  return (
    <div className="h-full overflow-y-auto pr-1">
      <div className="space-y-6 pb-12">
        {/* Header Section */}
        <div className="flex flex-col gap-1 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2 mb-1">
            <div className="p-2 bg-blue-50 rounded-xl border border-blue-100/50 shadow-sm">
              <AiOutlineSafety className="text-[17px] text-blue-600 font-bold" />
            </div>
            <h2 className="text-[17px] font-bold text-gray-800 tracking-tight">
              Safety & Security Hub
            </h2>
          </div>
          <p className="text-[11px] text-gray-500 font-medium ml-1">
            Govern organization-wide access policies, manage credential standards, and audit system entry points.
          </p>
        </div>

        {/* Content Layout */}
        <div className="flex flex-col gap-6">
          {/* Top Section: Role Management */}
          <div className="flex flex-col gap-6">
            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm shadow-gray-200/40 p-5 flex flex-col h-full">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center border border-gray-100">
                    <FiUsers className="text-[16px] text-gray-400" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-[14px] font-bold text-gray-800 tracking-tight leading-none mb-1">
                      Organization Module Policies
                    </h3>
                    <p className="text-[11px] font-medium text-gray-400 uppercase tracking-tighter">
                      Assign module-level CRUD permissions and route access per role
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {!isLoadingPositions && (
                    <div className="px-3 py-1.5 bg-blue-50/50 border border-blue-100 rounded-lg">
                      <span className="text-[10px] font-bold text-blue-600 uppercase">
                        {positions.length} Active Positions
                      </span>
                    </div>
                  )}
                  <button
                    onClick={() => setShowPositionModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-[11px] font-bold shadow-sm shadow-blue-500/20 transition-all active:scale-95"
                  >
                    <FiPlus className="text-[12px]" />
                    Add Position
                  </button>
                </div>
              </div>



              {isLoadingPositions ? (
                <div className="flex-1 flex flex-col items-center justify-center py-20">
                  <div className="w-8 h-8 border-3 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                  <p className="mt-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">Hydrating Roles...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {positions.map((role) => {
                    const isAdminRole = role.name.toLowerCase().includes("admin") || role.name.toLowerCase() === "company-admin";
                    return (
                      <div
                        key={role._id}
                        className={`group p-4 border rounded-2xl transition-all duration-300 flex flex-col gap-4 ${isAdminRole
                            ? "border-amber-100 bg-amber-50/30 shadow-sm shadow-amber-500/5"
                            : "border-gray-50 bg-gray-50/30 hover:bg-white hover:border-blue-100 hover:shadow-lg hover:shadow-blue-500/5"
                          }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className={`p-2.5 rounded-xl border-2 transition-transform group-hover:scale-105 ${isAdminRole ? "bg-white border-amber-50 text-amber-500" : "bg-white border-gray-50 text-gray-400 group-hover:text-blue-500 group-hover:border-blue-50"
                            }`}>
                            <FiShield className="text-[18px]" />
                          </div>
                          {isAdminRole ? (
                            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-100/50 border border-amber-200/50 rounded-lg text-[10px] font-bold text-amber-600 uppercase">
                              <FiLock className="text-[10px]" /> Immutable
                            </div>
                          ) : (
                            <button
                              onClick={() => handleEditRole(role)}
                              className="p-2 text-gray-400 hover:text-blue-500 bg-white border border-gray-50 rounded-lg shadow-sm transition-all active:scale-95"
                            >
                              <MdEdit className="text-[16px]" />
                            </button>
                          )}
                        </div>
                        <div className="flex flex-col gap-1">
                          <h4 className="text-[13px] font-extrabold text-gray-800 tracking-tight leading-none">
                            {role.name}
                          </h4>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-gray-400 py-0.5 rounded uppercase">
                              {isAdminRole ? "System Root" : `${role.allowedRoutes?.length || 0} Routes • ${countScopes(role.permissions)} Scopes`}
                            </span>
                            <span className={`w-1 h-1 rounded-full ${role.isActive ? "bg-green-500" : "bg-red-400"}`} />
                          </div>
                        </div>
                        <p className="text-[11px] font-medium text-gray-500 leading-snug line-clamp-2">
                          {isAdminRole ? "Global read/write/delete access across all organization modules and settings." : "Customized policy with granular module routing and permissions."}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Section: Credential Management */}
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {/* Password Section */}
            <div className="xl:col-span-2 bg-white border border-gray-100 rounded-2xl shadow-sm p-6 flex flex-col gap-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-50 rounded-xl border border-rose-100">
                  <FiLock className="text-rose-500" />
                </div>
                <h3 className="text-[14px] font-bold text-gray-800 tracking-tight">Identity Credentials</h3>
              </div>

              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-tighter">Current Authentication Key</label>
                  <div className="relative group">
                    <input
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-[12px] font-bold transition-all outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/5 placeholder:text-gray-300"
                      placeholder="Verify present key"
                    />
                    <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-blue-500 transition-colors">
                      {showCurrentPassword ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-tighter">New Security Protocol</label>
                  <div className="relative group">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-[12px] font-bold transition-all outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/5 placeholder:text-gray-300"
                      placeholder="Establish new key"
                    />
                    <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-blue-500 transition-colors">
                      {showNewPassword ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-400 ml-1 font-medium italic">Standard 8-character complexity required</p>
                </div>

                <div className="flex flex-col gap-1.5 pb-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-tighter">Verify New Key</label>
                  <div className="relative group">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-[12px] font-bold transition-all outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/5 placeholder:text-gray-300"
                      placeholder="Re-enter for confirmation"
                    />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-blue-500 transition-colors">
                      {showConfirmPassword ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="w-full py-2.5 bg-gray-800 hover:bg-black text-white rounded-xl text-[12px] font-bold shadow-lg shadow-gray-200/40 transition-all active:scale-95 disabled:opacity-50"
                >
                  {isChangingPassword ? "Synching Creds..." : "Update Authentication Key"}
                </button>
              </form>
            </div>

            {/* 2FA Section */}
            <div className="xl:col-span-1 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg shadow-blue-500/20 p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/20 backdrop-blur-md rounded-xl border border-white/30">
                    <FiSmartphone className="text-white" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-[14px] font-bold text-white tracking-tight leading-none mb-1">Double-Auth Protocol</h3>
                    <p className="text-[10px] font-bold text-blue-100 uppercase tracking-tighter">Active Session Security</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer pointer-events-auto">
                  <input
                    type="checkbox"
                    checked={twoFactorEnabled}
                    onChange={handleToggle2FA}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5.5 bg-white/20 backdrop-blur-md rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-blue-600 after:content-[''] after:absolute after:top-[3px] after:start-[3px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-white"></div>
                </label>
              </div>
              <p className="text-[11px] text-blue-50 font-medium leading-relaxed mt-2 p-3 bg-white/10 rounded-xl border border-white/10">
                Layered security adds a verification step through your authenticated device, shielding your intelligence assets from unauthorized entry.
              </p>
            </div>
          </div>
        </div>
      </div>

      {showRoleEditor && selectedRole && (
        <RolePermissionEditor
          role={selectedRole}
          companyId={companyId}
          onUpdate={handleUpdateRole}
          onClose={() => {
            setShowRoleEditor(false);
            setSelectedRole(null);
          }}
        />
      )}

      {showPositionModal && (
        <AddPosition
          isOpen={showPositionModal}
          setShowModal={setShowPositionModal}
          companyId={companyId}
          initialValues={null}
        />
      )}
    </div>
  );
};

export default SecuritySettings;
