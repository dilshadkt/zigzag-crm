import React, { useState } from "react";
import { useAttention, useCanSeeAttention } from "../dashboard/attention/api";
import { SIDE_MENU, SETTINGS } from "../../constants";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useRouteAccess } from "../../hooks/useRouteAccess";
import { usePermissions } from "../../hooks/usePermissions";
import {
  useSidebarTaskCounts,
  useGetUnreadMessageCount,
  useIsDepartmentHead,
} from "../../api/hooks";
import { useIsReporter } from "../../api/hooks/dashboard";
import { useTicketCounts } from "../../features/tickets/hooks/useTickets";
import SupportSection from "./SupportSection";
import { useMyPolicies } from "../../features/hr/hooks/useHr";
import { useKpiWaiting } from "../../features/kpi/api";
import { useIncentivesWaiting } from "../../features/incentives/api";
import { signOutOfApp } from "../../pwa/closeGuard";
import SidebarMenu from "./SidebarMenu";
import SidebarRail from "./SidebarRail";
import logo from "../../assets/icons/logo.svg";

const ALWAYS_ACCESSIBLE_ROUTES = ["dashboard", "board", "settings", "tickets"];
// Staff only (clients never see these)
const STAFF_ROUTES = ["policies", "my-journey", "my-expenses", "task-requests", "daily-reports"];

const Sidebar = () => {
  const { user, companyId } = useAuth();
  const effectiveCompanyId = companyId || user?.company;
  const { userPosition } = useRouteAccess();
  const { hasAdminDashboardAccess, hasPermission } = usePermissions();
  const { isDepartmentHead, totalActionRequiredCount } = useIsDepartmentHead(effectiveCompanyId, !!user);
  const { isReporter } = useIsReporter(!!user && user.role === "employee");

  // Get current month in YYYY-MM format for tasks on review
  const getCurrentMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  };

  // Badge counts (totals only, no task payloads)
  const {
    tasksOnReview: tasksOnReviewCount,
    tasksOnPublish: tasksOnPublishCount,
    clientReview: clientReviewCount,
  } = useSidebarTaskCounts(getCurrentMonth(), !!user);

  // Fetch unread messages count
  const { data: unreadMessageCount = 0 } = useGetUnreadMessageCount();
  // Things on the dashboard that need someone to act (same list as the dashboard panel)
  const canSeeAttention = useCanSeeAttention();
  const { data: attentionData } = useAttention(canSeeAttention);
  const attentionCount = attentionData?.total || 0;
  const { data: ticketCounts } = useTicketCounts(!!user);
  const issueCount = ticketCounts?.active || 0;
  // Policies and notices this person still has to acknowledge
  const { data: myPolicies } = useMyPolicies(!!user && user.role !== "client");
  const policyCount = myPolicies?.pending || 0;
  // KPI shows once it is set up: to reviewers, and to staff when their score is open to them
  const { data: kpi } = useKpiWaiting(!!user && user.role !== "client");
  const showKpi = Boolean(kpi?.enabled && (kpi.visible || kpi.access?.reviews || kpi.access?.adjust));
  const kpiCount = (kpi?.review?.length || 0) + (kpi?.calibrate?.length || 0) + (kpi?.approve?.length || 0) + (kpi?.adjustments || 0) + (kpi?.appeals || 0);
  // Incentives: always for the admin, who starts them; then for whoever works on them or earns
  const { data: incentives } = useIncentivesWaiting(!!user && user.role !== "client");
  const showIncentives = Boolean(incentives?.access?.approve || (incentives?.enabled && (incentives.visible || incentives.access?.any)));

  // Check if user has admin dashboard access permission
  const isCompanyAdmin = user?.role === "company-admin";
  const canAccessAdminDashboard = !isCompanyAdmin && hasAdminDashboardAccess();

  const sidebarMenuItems = SIDE_MENU.map((item) => {
    // If the item is "Dashboard", construct its children
    if (item.routeKey === "dashboard") {
      const allowedRoutes = userPosition?.allowedRoutes || [];

      let children = [];

      // 1. Add "Main Dashboard" only if user is NOT an admin
      if (!isCompanyAdmin) {
        children.push({
          id: 101,
          title: "Main Dashboard",
          path: "/",
          routeKey: "dashboard",
        });
      }

      // 2. Insert "Company Dashboard" if user has access
      if (isCompanyAdmin) {
        children.push({
          id: 1301,
          title: "Dashboard", // Admins see it simply as "Dashboard"
          path: "/",
          routeKey: "dashboard",
        });
      } else if (canAccessAdminDashboard) {
        children.push({
          id: 1301,
          title: "Company Dashboard",
          path: "/company-dashboard",
          routeKey: "company-dashboard",
        });
      }

      // 3. Add other dashboard sub-items template
      const dashboardTemplate = SIDE_MENU.find(i => i.routeKey === "dashboard");
      const otherDashboards = dashboardTemplate?.children?.filter(
        child => child.routeKey !== "dashboard"
      ) || [];

      otherDashboards.forEach(child => {
        if (isCompanyAdmin || allowedRoutes.includes(child.routeKey)) {
          children.push(child);
        }
      });

      if (isReporter || isCompanyAdmin) {
        children.push({
          id: 108,
          title: "Reporter Dashboard",
          path: "/reporter-dashboard",
          routeKey: "reporter-dashboard",
        });
      }

      if (isDepartmentHead || isCompanyAdmin) {
        children.push({
          id: 107,
          title: "Department Dashboard",
          path: "/department-dashboard",
          routeKey: "department-dashboard",
        });
      }

      return {
        ...item,
        children,
        path: undefined // So it becomes a collapsible/dropdown menu instead of a direct link
      };
    }

    // Transform Settings for all users into a dropdown
    if (item.routeKey === "settings") {
      let settingsChildren = [];

      if (isCompanyAdmin) {
        // For admins, show all settings from the constant
        settingsChildren = SETTINGS.map(s => ({
          id: 1200 + s.id,
          title: s.title,
          path: `/settings/${s.path}`,
          routeKey: "settings"
        }));
      } else {
        // For employees, show based on permissions
        settingsChildren = [
          {
            id: 1201,
            title: "Profile",
            path: "/settings/account",
            routeKey: "settings",
          },
          {
            id: 1207,
            title: "Integration",
            path: "/settings/integration",
            routeKey: "settings",
          },
        ];

        // My Company related management
        if (
          hasPermission("settings", "manageCompany") ||
          hasPermission("settings", "managePositions") ||
          hasPermission("settings", "manageTaskFlows")
        ) {
          settingsChildren.push({
            id: 1204,
            title: "My Company",
            path: "/settings/company",
            routeKey: "settings",
          });
        }

        // Security (Security Hub)
        if (hasPermission("settings", "manageSecurity") || hasPermission("settings", "manageRoles")) {
          settingsChildren.push({
            id: 1205,
            title: "Security",
            path: "/settings/safety",
            routeKey: "settings",
          });
        }

        // Master configuration
        if (hasPermission("settings", "manageMaster")) {
          settingsChildren.push({
            id: 1206,
            title: "Master",
            path: "/settings/master",
            routeKey: "settings",
          });
          settingsChildren.push({
            id: 1207,
            title: "Rules",
            path: "/settings/rules",
            routeKey: "settings",
          });
        }

        if (["configure", "reviewAll", "calibrate", "approve"].some((key) => hasPermission("kpi", key))) {
          settingsChildren.push({
            id: 1209,
            title: "KPI Setup",
            path: "/settings/kpi",
            routeKey: "settings",
          });
        }
      }

      // Return a collapsible settings menu
      return {
        ...item,
        children: settingsChildren,
        path: undefined // Remove direct path so it only toggles
      };
    }

    return item;
  });

  // Filter sidebar items based on user's position allowed routes
  const filteredSidebar = sidebarMenuItems.filter((item) => {
    if (item.routeKey === "my-kpi") return showKpi;
    if (item.routeKey === "incentives") return showIncentives;

    // Company admins have full access to all menu items
    if (isCompanyAdmin) {
      return true;
    }

    // Certain routes are always accessible to everyone
    if (item.title === "My Calls" && user?.role === "client") {
      return false;
    }

    if (ALWAYS_ACCESSIBLE_ROUTES.includes(item.routeKey)) {
      return true;
    }

    if (STAFF_ROUTES.includes(item.routeKey)) {
      return user?.role !== "client";
    }

    // For other menu items, check if the routeKey is in their allowed routes
    const allowedRoutes = userPosition?.allowedRoutes || [];
    return allowedRoutes.includes(item.routeKey);
  });

  // Additional debug for each menu item
  if (user?.role !== "company-admin") {
    SIDE_MENU.forEach((item) => {
      const allowedRoutes = userPosition?.allowedRoutes || [];
      const isAlwaysAccessible = ALWAYS_ACCESSIBLE_ROUTES.includes(item.routeKey);
      const hasRouteAccess = allowedRoutes.includes(item.routeKey);
      const hasAccess = isAlwaysAccessible || hasRouteAccess;
    });
  }

  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Get count for "Task on Review", "Task on Publish", and "Client Review" menu items
  const getTaskCount = (menuItem) => {
    if (menuItem.routeKey === "task-on-review") {
      return tasksOnReviewCount || null;
    }
    if (menuItem.routeKey === "task-on-publish") {
      return tasksOnPublishCount || null;
    }
    if (menuItem.routeKey === "client-review") {
      return clientReviewCount || null;
    }
    if (menuItem.routeKey === "messenger" && unreadMessageCount > 0) {
      return unreadMessageCount;
    }
    if (menuItem.routeKey === "my-kpi" && kpiCount > 0) {
      return kpiCount;
    }
    if (menuItem.routeKey === "incentives" && incentives?.todo?.length > 0) {
      return incentives.todo.length;
    }
    if (menuItem.routeKey === "policies" && policyCount > 0) {
      return policyCount;
    }
    if (menuItem.routeKey === "tickets" && issueCount > 0) {
      return issueCount;
    }
    if (["dashboard", "company-dashboard", "hr-dashboard"].includes(menuItem.routeKey) && attentionCount > 0) {
      return attentionCount;
    }
    if (menuItem.routeKey === "department-dashboard" && totalActionRequiredCount > 0) {
      return totalActionRequiredCount;
    }
    return null;
  };

  const [expanded, setExpanded] = useState(() => {
    try {
      return localStorage.getItem("sidebar-expanded") === "1";
    } catch {
      return false;
    }
  });
  const toggleSidebar = () => {
    setExpanded((prev) => {
      try {
        localStorage.setItem("sidebar-expanded", prev ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !prev;
    });
  };

  const handleLogout = () => {
    signOutOfApp("/auth/signin");
  };
  return (
    <aside
      className={`hidden lg:block relative shrink-0 my-3 ml-3 transition-[width] duration-300 ease-in-out ${
        expanded ? "w-[240px]" : "w-[88px]"
      }`}
    >
    <section
      className="absolute inset-0 flex flex-col justify-between overflow-hidden
     rounded-[24px] gap-y-2 bg-white p-3"
    >
      <div className="flex flex-col  overflow-y-auto overflow-x-hidden scrollbar-hover pl-2">
        <button
          onClick={toggleSidebar}
          title={expanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
          className={`mb-2 rounded-[10px] flexStart text-[#7D8592] ${expanded ? "px-2 py-[10px] gap-x-3.5" : "w-full h-12 !justify-center"} hover:bg-[#ECF3FF] hover:text-[#3F8CFF] transition-colors`}
        >
          <img src={logo} alt="" className="w-7 h-7 shrink-0" />
          {expanded && <span className="text-sm whitespace-nowrap">Collapse</span>}
        </button>
        {expanded ? (
          <SidebarMenu
            items={filteredSidebar}
            pathname={pathname}
            getTaskCount={getTaskCount}
            onNavigate={navigate}
          />
        ) : (
          <SidebarRail
            items={filteredSidebar}
            pathname={pathname}
            getTaskCount={getTaskCount}
            onNavigate={navigate}
          />
        )}
      </div>
      <SupportSection handleLogout={handleLogout} collapsed={!expanded} />
    </section>
    </aside>
  );
};

export default Sidebar;
