import { useQuery } from "@tanstack/react-query";
import apiClient from "../../../api/client";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import { getCurrentMonthKey } from "../../../lib/dateUtils";

// What needs someone to act (crm-api attentionController): people over their
// hours, leaves with work due, cancelled leaves with cover to undo, client
// work not created yet, and work still assigned to people who left or who are not in the project's team. The server limits each part to who may fix it.

/** Whether this user can fix any of it: planners, HR / leave approvers, department heads. */
export const useCanSeeAttention = () => {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  if (!user || user.role === "client") return false;
  if (user.role === "company-admin") return true;
  return (
    (hasPermission("tasks", "create") && hasPermission("tasks", "edit")) ||
    hasPermission("vacations", "approve") ||
    // HR checks medical documents for long sick leave
    (user.positionDetails?.allowedRoutes || []).some(
      (route) => route === "hr-dashboard" || route === "/hr-dashboard" || route === "*"
    ) ||
    hasPermission("employees", "delete") ||
    // work given to people outside a project's team
    hasPermission("projects", "edit") ||
    // HR: candidate details to check, internships ending, people leaving
    hasPermission("hr", "manageCandidates") ||
    hasPermission("hr", "manageInterns") ||
    hasPermission("hr", "manageExits") ||
    hasPermission("departmentDashboard", "closeConflicts")
  );
};

/**
 * month: the month the page is showing (YYYY-MM). Client work to plan is then
 * that month's only; everything else is the same for every month. The current
 * month is the default list, shared with the sidebar and the bell.
 */
export const useAttention = (enabled = true, month = null) => {
  const selected = month && month !== getCurrentMonthKey() ? month : null;
  return useQuery({
    queryKey: selected ? ["attention", selected] : ["attention"],
    queryFn: () =>
      apiClient.get("/calendar/attention", { params: selected ? { month: selected } : {} }).then((res) => res.data),
    enabled,
    // While another month loads the rest of the list stays, but never the old
    // month's work: it could be opened and planned by mistake.
    placeholderData: (previous) =>
      previous?.items && { ...previous, items: previous.items.filter((item) => item.kind !== "month_plan") },
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    retry: false,
  });
};
