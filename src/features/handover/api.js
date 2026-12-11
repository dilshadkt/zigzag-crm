import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/client";

// Handing a leaving (or former / deleted) employee's work to others
// (crm-api handoverController). Item types: subTask, task, rule, flowStage, checklist.

export const useHandover = (employeeId, enabled = true) =>
  useQuery({
    queryKey: ["handover", employeeId],
    queryFn: () => apiClient.get(`/employee/${employeeId}/handover`).then((res) => res.data),
    enabled: Boolean(employeeId) && enabled,
    staleTime: 0,
    retry: false,
  });

export const useApplyHandover = (employeeId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assignments) =>
      apiClient.post(`/employee/${employeeId}/handover`, { assignments }).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["handover", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["attention"] });
      queryClient.invalidateQueries({ queryKey: ["companyTodayTasks"] });
      queryClient.invalidateQueries({ queryKey: ["companyFilteredTasks"] });
      queryClient.invalidateQueries({ queryKey: ["calendarData"] });
      queryClient.invalidateQueries({ queryKey: ["projectDetails"] });
    },
  });
};

/** Mirrors crm-api services/handover/handover.js canJustRemove. */
export const canJustRemove = (item) => {
  switch (item.type) {
    case "subTask":
      return item.otherAssignees > 0;
    case "task":
      return !item.unassigned;
    case "rule":
      return item.otherAssignees > 0 || item.hasFlow;
    case "flowStage":
      return Boolean(item.role);
    case "checklist":
      return true;
    default:
      return false;
  }
};
