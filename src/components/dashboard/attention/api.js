import { useQuery } from "@tanstack/react-query";
import apiClient from "../../../api/client";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";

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

export const useAttention = (enabled = true) =>
  useQuery({
    queryKey: ["attention"],
    queryFn: () => apiClient.get("/calendar/attention").then((res) => res.data),
    enabled,
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    retry: false,
  });
