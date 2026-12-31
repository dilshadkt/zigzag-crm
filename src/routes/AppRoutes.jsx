import { Suspense, lazy } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";

// Layout Imports (Still static as they wrap many routes)
import AuthLayout from "../layouts/auth";
import DashboardLayout from "../layouts/dashboard";
import ProjectDetailLayout from "../layouts/projectDetail";
import SettingsLayout from "../layouts/settings";
import TaskDetailLayout from "../layouts/taskDetail";
import WelcomeLayout from "../layouts/welcome";

// Shared Components
import LoadingSpinner from "../components/LoadingSpinner";
import { ProtectedRoute } from "../components/protectedRoute";
import WithRoleAcess from "../components/withRoleAccess";
import RouteAccess from "../components/withRoleAccess/RouteAccess";
import DepartmentDashboardAccess from "../components/withRoleAccess/DepartmentDashboardAccess";

// Lazy Loaded Pages
const Dashboard = lazy(() => import("../pages/dashboard"));
const Campaigns = lazy(() => import("../pages/campaigns"));
const CampaignDetails = lazy(() => import("../pages/campaigns/CampaignDetails"));
const Vacations = lazy(() => import("../features/vacations"));
const Tickets = lazy(() => import("../features/tickets"));
const Support = lazy(() => import("../features/support"));
const Accounts = lazy(() => import("../features/accounts"));
const MyExpenses = lazy(() => import("../features/accounts/MyExpenses"));
const TaskRequests = lazy(() => import("../features/taskRequests"));
const DailyReports = lazy(() => import("../features/dailyReports"));
const MyKpi = lazy(() => import("../features/kpi"));
const Incentives = lazy(() => import("../features/incentives"));
const KpiSetup = lazy(() => import("../features/kpi/setup"));
const MyPayslips = lazy(() => import("../features/accounts/MyPayslips"));
const SharedDocument = lazy(() => import("../features/accounts/SharedDocument"));
const Academy = lazy(() => import("../features/academy"));
const HR = lazy(() => import("../features/hr"));
const MyInterviews = lazy(() => import("../features/hr/interviewer/MyInterviews"));
const MyPolicies = lazy(() => import("../features/hr/policies/MyPolicies"));
const MyJourney = lazy(() => import("../features/hr/lifecycle/MyJourney"));
const CandidateDetailsForm = lazy(() => import("../features/hr/public/CandidateDetailsForm"));
const Website = lazy(() => import("../features/website"));
const StudentLogin = lazy(() => import("../features/academy/portal/StudentLogin"));
const StudentPortal = lazy(() => import("../features/academy/portal/StudentPortal"));
const CertificateVerify = lazy(() => import("../features/academy/CertificateVerify"));
const Employees = lazy(() => import("../pages/employees"));
const Messenger = lazy(() => import("../pages/messenger"));
const InfoPortal = lazy(() => import("../pages/infoPortal"));
const Prjects = lazy(() => import("../pages/projects"));
const Events = lazy(() => import("../pages/events"));
const WorkLoad = lazy(() => import("../pages/workLoad"));
const ProjectDetails = lazy(() => import("../pages/projectDetail"));
const TaskDetails = lazy(() => import("../pages/taskDetails"));
const CompanyTasks = lazy(() => import("../pages/companyTasks"));
const MyTasks = lazy(() => import("../pages/myTasks"));
const MySubTasks = lazy(() => import("../pages/mySubTasks"));
const MyProjects = lazy(() => import("../pages/myProjects"));
const MyPoints = lazy(() => import("../pages/myPoints"));
const TodayTasks = lazy(() => import("../pages/todayTasks"));
const Board = lazy(() => import("../pages/board"));
const Account = lazy(() => import("../pages/settings/accounts"));
const SignIn = lazy(() => import("../pages/auth/signin"));
const Register = lazy(() => import("../pages/auth/register"));
const SingUpSuccess = lazy(() => import("../pages/auth/success"));
const ForgetPassword = lazy(() => import("../pages/auth/forgetPassword"));
const PortalSignIn = lazy(() => import("../pages/auth/portalSignin"));
const ClientDashboard = lazy(() => import("../pages/dashboard/ClientDashboard"));
const WelcomeHome = lazy(() => import("../pages/welcome/home"));
const GetStart = lazy(() => import("../pages/welcome/getStart"));
const ProfileImageUpload = lazy(() => import("../pages/welcome/profile"));
const MobileNumberInput = lazy(() => import("../pages/welcome/mobile"));
const Unauthorized = lazy(() => import("../pages/Unauthorized"));
const EditProject = lazy(() => import("../pages/editProject"));
const EmployeeDetails = lazy(() => import("../pages/employeeDetails/EmployeeDetails"));
const ProjectsAnalytics = lazy(() => import("../pages/projectAnalytics"));
const ProjectAnalyticsDetails = lazy(() => import("../pages/ProjectAnalyticsDetails"));
const Company = lazy(() => import("../pages/settings/company"));
const FlowBuilder = lazy(() => import("../pages/settings/company/FlowBuilder"));
const Master = lazy(() => import("../pages/settings/master"));
const Rules = lazy(() => import("../pages/settings/rules"));
const Notification = lazy(() => import("../pages/settings/notification"));
const Safety = lazy(() => import("../pages/settings/safety"));
const NotificationsPage = lazy(() => import("../pages/notifications"));
const Meetings = lazy(() => import("../pages/meetings"));
const PrivacyPolicy = lazy(() => import("../pages/public/PrivacyPolicy"));
const TermsOfService = lazy(() => import("../pages/public/TermsOfService"));
const PublicLanding = lazy(() => import("../pages/public/Home"));
const StickyNotes = lazy(() => import("../pages/stickyNotes"));
const Timer = lazy(() => import("../pages/timer"));
const ActivityStreamPage = lazy(() => import("../pages/activityStream"));
const PendingWorks = lazy(() => import("../pages/pendingWorks"));
const EmployeeSubTasks = lazy(() => import("../pages/employeeSubTasks/EmployeeSubTasks"));
const TaskDetailPage = lazy(() => import("../pages/taskDetail"));
const TaskOnReview = lazy(() => import("../pages/taskOnReview"));
const TaskOnPublish = lazy(() => import("../pages/taskOnPublish"));
const ClientReview = lazy(() => import("../pages/clientReview"));
const Calendar = lazy(() => import("../features/calender"));
const Attendance = lazy(() => import("../features/attendance"));
const CompanyDashboard = lazy(() => import("../pages/companyDashboard"));
const LeadsPage = lazy(() => import("../pages/leads"));
const LeadDetailsPage = lazy(() => import("../pages/leads/LeadDetails"));
const LeadSettingsPage = lazy(() => import("../pages/leads/LeadSettings"));
const TelecallerDesk = lazy(() => import("../features/telecaller"));
const Billing = lazy(() => import("../pages/settings/billing"));
const LeadDashboard = lazy(() => import("../pages/dashboard/LeadDashboard"));
const ReporterDashboard = lazy(() => import("../pages/dashboard/ReporterDashboard"));
const EmployeeDashboard = lazy(() => import("../pages/dashboard/EmployeeDashboard"));
const CostDashboard = lazy(() => import("../pages/dashboard/CostDashboard"));
const HRDashboard = lazy(() => import("../pages/dashboard/HRDashboard"));
const DigitalDashboard = lazy(() => import("../pages/dashboard/DigitalDashboard"));
const DepartmentDashboard = lazy(() => import("../pages/dashboard/DepartmentDashboard"));
const DepartmentTeamTasks = lazy(() => import("../pages/dashboard/DepartmentTeamTasks"));
const Leaderboard = lazy(() => import("../pages/Leaderboard"));
const Integration = lazy(() => import("../pages/settings/Integration"));
const SocialSettings = lazy(() => import("../pages/settings/SocialSettings"));
const ClientWorkPage = lazy(() => import("../pages/dashboard/ClientDashboard/ClientWorkPage"));
const PortalReviewPage = lazy(() => import("../pages/dashboard/ClientDashboard/PortalReviewPage"));

import {
  ClientOverviewPage,
  ClientStatsDashboardPage,
  ClientLeadsPage,
  ClientFollowUpsPage,
  ClientCampaignsPage,
  ClientInsightsPage,
  ClientSchedulePage,
  ClientSalesTeamPage,
  ClientLeadDetailsPage,
  ClientLeadReportsPage
} from "../pages/dashboard/ClientDashboard/ClientPages";

const DepartmentEmployeeTodayRedirect = () => {
  const { employeeId } = useParams();
  return (
    <Navigate
      to={`/department-dashboard/team-tasks?employee=${employeeId}`}
      replace
    />
  );
};

const AppRoutes = () => {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Routes>
        {/* Public pages — no login. Used for Google OAuth branding too. */}
        <Route path="/home" element={<PublicLanding />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        {/* Private share links for invoices and proposals, opened by clients without signing in */}
        <Route path="/share/:type/:token" element={<SharedDocument />} />
        {/* Academy: student portal (its own login) and public certificate check */}
        <Route path="/student/login" element={<StudentLogin />} />
        <Route path="/student/*" element={<StudentPortal />} />
        <Route path="/verify/certificate" element={<CertificateVerify />} />
        <Route path="/verify/certificate/:number" element={<CertificateVerify />} />
        {/* HR: the private link a candidate uses to send their details */}
        <Route path="/candidate/details/:token" element={<CandidateDetailsForm />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route
            index
            element={
              <RouteAccess>
                <Dashboard />
              </RouteAccess>
            }
          />
          <Route
            path="company-dashboard"
            element={
              <RouteAccess>
                <CompanyDashboard />
              </RouteAccess>
            }
          />
          <Route
            path="hr-dashboard"
            element={
              <RouteAccess>
                <HRDashboard />
              </RouteAccess>
            }
          />
          <Route
            path="department-dashboard"
            element={
              <RouteAccess>
                <DepartmentDashboardAccess>
                  <DepartmentDashboard />
                </DepartmentDashboardAccess>
              </RouteAccess>
            }
          />
          <Route
            path="department-dashboard/team-tasks"
            element={
              <RouteAccess>
                <DepartmentDashboardAccess>
                  <DepartmentTeamTasks />
                </DepartmentDashboardAccess>
              </RouteAccess>
            }
          />
          <Route
            path="department-dashboard/employee/:employeeId/today"
            element={
              <RouteAccess>
                <DepartmentEmployeeTodayRedirect />
              </RouteAccess>
            }
          />
          <Route
            path="lead-dashboard"
            element={
              <RouteAccess>
                <LeadDashboard />
              </RouteAccess>
            }
          />
          <Route
            path="digital-dashboard"
            element={
              <RouteAccess>
                <DigitalDashboard />
              </RouteAccess>
            }
          />
          <Route
            path="reporter-dashboard"
            element={
              <RouteAccess>
                <ReporterDashboard />
              </RouteAccess>
            }
          />
          <Route
            path="employee-dashboard"
            element={
              <RouteAccess>
                <EmployeeDashboard />
              </RouteAccess>
            }
          />
          <Route
            path="cost-dashboard"
            element={
              <RouteAccess>
                <CostDashboard />
              </RouteAccess>
            }
          />

          <Route
            path="my-points"
            element={
              <RouteAccess>
                <MyPoints />
              </RouteAccess>
            }
          />
          <Route
            path="projects"
            element={
              <RouteAccess>
                <Prjects />
              </RouteAccess>
            }
          />
          <Route
            path="sticky-notes"
            element={
              <RouteAccess>
                <StickyNotes />
              </RouteAccess>
            }
          />
          <Route
            path="timer"
            element={
              <RouteAccess>
                <Timer />
              </RouteAccess>
            }
          />
          <Route
            path="meetings"
            element={
              <RouteAccess>
                <Meetings />
              </RouteAccess>
            }
          />
          {/* Every staff member: their own notifications (the bell's "Open full page") */}
          <Route path="notifications" element={<NotificationsPage />} />
          <Route
            path="activity-stream"
            element={
              <RouteAccess>
                <ActivityStreamPage />
              </RouteAccess>
            }
          />
          <Route
            path="pending-works"
            element={
              <RouteAccess>
                <PendingWorks />
              </RouteAccess>
            }
          />
          <Route
            path="leaderboard"
            element={
              <RouteAccess>
                <Leaderboard />
              </RouteAccess>
            }
          />
          <Route path="projects-analytics" element={<ProjectsAnalytics />} />

          <Route
            path="projects-analytics/:projectId"
            element={<ProjectAnalyticsDetails />}
          />
          <Route path="projects/:projectId" element={<ProjectDetailLayout />}>
            <Route index element={<ProjectDetails />} />
            <Route path=":taskId" element={<TaskDetails />} />
          </Route>
          <Route path="projects/:projectId/edit" element={<EditProject />} />
          <Route path="tasks/:taskId" element={<TaskDetailLayout />}>
            <Route index element={<TaskDetailPage />} />
          </Route>

          {/* Campaign Routes */}
          <Route
            path="campaigns"
            element={
              <RouteAccess>
                <Campaigns />
              </RouteAccess>
            }
          />
          <Route
            path="campaigns/:id"
            element={
              <RouteAccess>
                <CampaignDetails />
              </RouteAccess>
            }
          />

          <Route path="calender" element={<RouteAccess><Calendar /></RouteAccess>} />
          <Route path="vacations" element={<RouteAccess><Vacations /></RouteAccess>} />
          <Route path="tickets" element={<RouteAccess><Tickets /></RouteAccess>} />
          {/* Every staff member: CRM bug reports and feature requests (sidebar Support button) */}
          <Route path="support" element={<Support />} />
          <Route path="accounts/*" element={<RouteAccess><Accounts /></RouteAccess>} />
          <Route path="academy/*" element={<RouteAccess><Academy /></RouteAccess>} />
          <Route path="hr/*" element={<RouteAccess><HR /></RouteAccess>} />
          {/* Any staff member: interviews they sit on (opened from notifications) */}
          <Route path="interviews" element={<MyInterviews />} />
          <Route path="interviews/:id" element={<MyInterviews />} />
          {/* Every staff member: HR policies and notices to read and acknowledge */}
          <Route path="policies" element={<MyPolicies />} />
          {/* Every staff member: own onboarding and reviews; managers see their team here */}
          <Route path="my-journey" element={<MyJourney />} />
          <Route path="my-journey/:id" element={<MyJourney />} />
          <Route path="website/*" element={<RouteAccess><Website /></RouteAccess>} />
          {/* Every staff member: ask for an expense to be paid, and see their own requests */}
          <Route path="my-expenses" element={<MyExpenses />} />
          {/* Every staff member: ask for a task; heads and coordinators approve here */}
          <Route path="task-requests" element={<TaskRequests />} />
          {/* Every staff member: own reports; heads and management review here */}
          <Route path="daily-reports" element={<DailyReports />} />
          {/* Own KPI score; heads and management review here */}
          <Route path="my-kpi" element={<MyKpi />} />
          {/* Own commission; the accountant, HR and admin work on the month here */}
          <Route path="incentives" element={<Incentives />} />
          <Route path="my-payslips" element={<RouteAccess><MyPayslips /></RouteAccess>} />
          <Route path="employees" element={<RouteAccess><Employees /></RouteAccess>} />
          <Route
            path="leads"
            element={
              <RouteAccess>
                <LeadsPage />
              </RouteAccess>
            }
          />
          <Route
            path="my-calls"
            element={
              <RouteAccess>
                <TelecallerDesk view="today" />
              </RouteAccess>
            }
          />
          <Route
            path="my-calls/overdue"
            element={
              <RouteAccess>
                <TelecallerDesk view="overdue" />
              </RouteAccess>
            }
          />
          <Route
            path="my-calls/upcoming"
            element={
              <RouteAccess>
                <TelecallerDesk view="upcoming" />
              </RouteAccess>
            }
          />
          <Route
            path="my-calls/leads"
            element={
              <RouteAccess>
                <TelecallerDesk view="leads" />
              </RouteAccess>
            }
          />
          <Route
            path="my-calls/tasks"
            element={
              <RouteAccess>
                <TelecallerDesk view="tasks" />
              </RouteAccess>
            }
          />
          <Route
            path="my-calls/pipeline"
            element={
              <RouteAccess>
                <TelecallerDesk view="pipeline" />
              </RouteAccess>
            }
          />
          <Route path="leads/my-desk" element={<Navigate to="/my-calls" replace />} />
          <Route path="leads/my-desk/overdue" element={<Navigate to="/my-calls/overdue" replace />} />
          <Route path="leads/my-desk/upcoming" element={<Navigate to="/my-calls/upcoming" replace />} />
          <Route path="leads/my-desk/leads" element={<Navigate to="/my-calls/leads" replace />} />
          <Route
            path="leads/:leadId"
            element={
              <RouteAccess>
                <LeadDetailsPage />
              </RouteAccess>
            }
          />
          <Route
            path="leads/settings"
            element={
              <RouteAccess>
                <LeadSettingsPage />
              </RouteAccess>
            }
          />
          <Route
            path="attendance"
            element={
              <RouteAccess>
                <Attendance />
              </RouteAccess>
            }
          />
          <Route path="employees/:employeeId" element={<EmployeeDetails />} />
          <Route
            path="employees/:employeeId/subtasks"
            element={<EmployeeSubTasks />}
          />
          <Route
            path="messenger"
            element={
              <RouteAccess>
                <Messenger />
              </RouteAccess>
            }
          />
          <Route
            path="task-on-review"
            element={
              <RouteAccess>
                <TaskOnReview />
              </RouteAccess>
            }
          />
          <Route
            path="task-on-publish"
            element={
              <RouteAccess>
                <TaskOnPublish />
              </RouteAccess>
            }
          />

          <Route
            path="client-review"
            element={
              <RouteAccess>
                <ClientReview />
              </RouteAccess>
            }
          />
          <Route
            path="infoPortal"
            element={
              <RouteAccess>
                <InfoPortal />
              </RouteAccess>
            }
          />
          <Route
            path="events"
            element={
              <RouteAccess>
                <Events />
              </RouteAccess>
            }
          />
          <Route
            path="workload"
            element={
              <RouteAccess>
                <WorkLoad />
              </RouteAccess>
            }
          />
          <Route
            path="company-tasks"
            element={
              <WithRoleAcess
                allowedRoles={["company-admin"]}
                requiredPermission={{ category: "tasks", action: "viewAll" }}
              >
                <CompanyTasks />
              </WithRoleAcess>
            }
          />
          <Route
            path="company-today-tasks"
            element={
              <RouteAccess>
                <WithRoleAcess
                  allowedRoles={["company-admin"]}
                  requiredPermission={{ category: "tasks", action: "viewAll" }}
                >
                  <CompanyTasks filter="today" />
                </WithRoleAcess>
              </RouteAccess>
            }
          />
          <Route
            path="my-tasks"
            element={
              <WithRoleAcess allowedRoles={["employee"]}>
                <MyTasks />
              </WithRoleAcess>
            }
          />
          <Route
            path="my-subtasks"
            element={
              <WithRoleAcess allowedRoles={["employee"]}>
                <MySubTasks />
              </WithRoleAcess>
            }
          />
          <Route
            path="my-projects"
            element={
              <WithRoleAcess allowedRoles={["employee"]}>
                <MyProjects />
              </WithRoleAcess>
            }
          />
          <Route
            path="today-tasks"
            element={
              <WithRoleAcess allowedRoles={["employee"]}>
                <TodayTasks />
              </WithRoleAcess>
            }
          />
          <Route
            path="today-subtasks"
            element={
              <WithRoleAcess allowedRoles={["employee"]}>
                <MySubTasks filter="today" />
              </WithRoleAcess>
            }
          />
          <Route
            path="board"
            element={
              <RouteAccess>
                <Board />
              </RouteAccess>
            }
          />
          <Route
            path="settings"
            element={
              <RouteAccess>
                <SettingsLayout />
              </RouteAccess>
            }
          >
            <Route index element={<Navigate to="account" replace />} />
            <Route
              path="account"
              element={
                <RouteAccess>
                  <Account />
                </RouteAccess>
              }
            />
            <Route
              path="notifications"
              element={
                <RouteAccess>
                  <Notification />
                </RouteAccess>
              }
            />
            <Route
              path="company"
              element={
                <RouteAccess>
                  <Company />
                </RouteAccess>
              }
            />
            {/* The API decides who may see or change it */}
            <Route path="kpi" element={<RouteAccess><KpiSetup /></RouteAccess>} />
            {["company/flows/new", "company/flows/:flowId"].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <RouteAccess>
                    <FlowBuilder />
                  </RouteAccess>
                }
              />
            ))}
            <Route
              path="master"
              element={
                <RouteAccess>
                  <Master />
                </RouteAccess>
              }
            />
            <Route
              path="rules"
              element={
                <RouteAccess>
                  <Rules />
                </RouteAccess>
              }
            />

            <Route
              path="safety"
              element={
                <RouteAccess>
                  <Safety />
                </RouteAccess>
              }
            />
            <Route
              path="billing"
              element={
                <RouteAccess>
                  <Billing />
                </RouteAccess>
              }
            />
            <Route
              path="integration"
              element={
                <RouteAccess>
                  <Integration />
                </RouteAccess>
              }
            />
            <Route
              path="social"
              element={
                <RouteAccess>
                  <SocialSettings />
                </RouteAccess>
              }
            />
          </Route>
        </Route>
        <Route path="/auth" element={<AuthLayout />}>
          <Route path="signin" element={<SignIn />} />
          <Route path="register" element={<Register />} />
          <Route path="sign-up-Success" element={<SingUpSuccess />} />
          <Route path="forget-password" element={<ForgetPassword />} />
        </Route>

        <Route path="/portal">
          <Route element={<AuthLayout />}>
            <Route path="login" element={<PortalSignIn />} />
          </Route>

          <Route element={<ClientDashboard />}>
            <Route path="dashboard" element={<ClientStatsDashboardPage />} />
            <Route path="overview" element={<ClientOverviewPage />} />
            <Route path="work" element={<ClientWorkPage />} />
            <Route path="review" element={<PortalReviewPage />} />
            <Route path="review/:itemId" element={<PortalReviewPage />} />
            <Route path="leads" element={<ClientLeadsPage />} />
            <Route path="leads/:leadId" element={<ClientLeadDetailsPage />} />
            <Route path="lead-reports" element={<ClientLeadReportsPage />} />
            <Route path="follow-ups" element={<ClientFollowUpsPage />} />
            <Route path="campaigns" element={<ClientCampaignsPage />} />
            <Route path="insights" element={<ClientInsightsPage />} />
            <Route path="schedule" element={<ClientSchedulePage />} />
            <Route path="sales-team" element={<ClientSalesTeamPage />} />

            {/* Default redirect */}
            <Route index element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>

        <Route path="unauthorized" element={<Unauthorized />} />

        <Route
          path="/welcome"
          element={
            <ProtectedRoute requireProfileComplete={false}>
              <WelcomeLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<WelcomeHome />} />
          <Route path="get-start" element={<GetStart />} />
          <Route path="user-profile" element={<ProfileImageUpload />} />
          <Route path="contact" element={<MobileNumberInput />} />
        </Route>
      </Routes>
    </Suspense>
  );
};


export default AppRoutes;
