import { useAuth } from "./useAuth";
import { useLocation } from "react-router-dom";

// Whether this user's position may open a route. Plain function so code outside
// the router (or outside React) can use the same rule as the hook.
export const canOpenRoute = (user, route) => {
  // Dashboard, Board, and Settings are always accessible to everyone
  if (
    route === "/" ||
    route === "/board" ||
    route === "/tickets" ||
    route.startsWith("/settings")
  ) {
    return true;
  }

  if (!user?.positionDetails?.allowedRoutes) {
    return false;
  }

  const allowedRoutes = user.positionDetails.allowedRoutes;
  const isLeadDetail =
    /^\/leads\/(?!settings(?:\/|$)|my-desk(?:\/|$))[^/]+$/.test(route);
  if (isLeadDetail && allowedRoutes.includes("my-calls")) {
    return true;
  }
  return allowedRoutes.some((allowedRoute) => {
    // Handle exact matches and wildcard routes
    if (allowedRoute === "*" || allowedRoute === "/") return true;
    if (allowedRoute.endsWith("*")) {
      const routePrefix = allowedRoute.slice(0, -1);
      return route.startsWith(routePrefix);
    }

    // Map route keys to actual paths
    const routeKeyToPath = {
      dashboard: "/",
      projects: "/projects",
      board: "/board",
      calender: "/calender",
      vacations: "/vacations",
      tickets: "/tickets",
      accounts: "/accounts",
      academy: "/academy",
      hr: "/hr",
      website: "/website",
      "my-payslips": "/my-payslips",
      employees: "/employees",
      messenger: "/messenger",
      leads: "/leads",
      "my-calls": "/my-calls",
      "task-on-review": "/task-on-review",
      settings: "/settings",
      "lead-dashboard": "/lead-dashboard",
      "employee-dashboard": "/employee-dashboard",
      "cost-dashboard": "/cost-dashboard",
      "company-dashboard": "/company-dashboard",
      "hr-dashboard": "/hr-dashboard",
      "digital-dashboard": "/digital-dashboard",
      "department-dashboard": "/department-dashboard",
      leaderboard: "/leaderboard",
      "sticky-notes": "/sticky-notes",
      timer: "/timer",
      notifications: "/notifications",
      "activity-stream": "/activity-stream",
      "pending-works": "/pending-works",
      attendance: "/attendance",
      campaigns: "/campaigns",
      infoPortal: "/infoPortal",
      events: "/events",
      workload: "/workload",
      "task-on-publish": "/task-on-publish",
      "client-review": "/client-review",
    };

    const expectedPath = routeKeyToPath[allowedRoute];
    return route === expectedPath || route.startsWith(expectedPath + "/");
  });
};

export const useRouteAccess = () => {
  const { user } = useAuth();
  const location = useLocation();

  const hasAccessToRoute = (route) => canOpenRoute(user, route);

  // Helper function to check if a route pattern matches a given route
  const routeMatches = (pattern, route) => {
    if (pattern === "*" || pattern === "/") return true;
    if (pattern.endsWith("*")) {
      const routePrefix = pattern.slice(0, -1);
      return route.startsWith(routePrefix);
    }
    return route === pattern;
  };

  const hasAccessToCurrentRoute = () => {
    return hasAccessToRoute(location.pathname);
  };

  const getAllowedRoutes = () => {
    return user?.positionDetails?.allowedRoutes || [];
  };

  const canAccessAnyRoute = (routes) => {
    return routes.some((route) => hasAccessToRoute(route));
  };

  return {
    hasAccessToRoute,
    hasAccessToCurrentRoute,
    getAllowedRoutes,
    canAccessAnyRoute,
    routeMatches,
    userPosition: user?.positionDetails,
    isPositionActive: user?.positionDetails?.isActive || false,
  };
};
