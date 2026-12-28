import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/client";

// Month planner (crm-api monthPlanController): the month's quota still to be made,
// as dated tasks for people with room. Nothing is created before "Create".

/** overrides: { [rowKey]: { count, flowId, skip } } */
export const useMonthPlanPreview = ({ month, overrides, enabled = true }) =>
  useQuery({
    queryKey: ["monthPlanPreview", month, overrides],
    queryFn: () =>
      apiClient.post("/calendar/month-plan/preview", { month, overrides }).then((res) => res.data),
    enabled: enabled && Boolean(month),
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const useMonthPlanHistory = ({ month, enabled = true }) =>
  useQuery({
    queryKey: ["monthPlanHistory", month],
    queryFn: () =>
      apiClient.get("/calendar/month-plan/history", { params: { month } }).then((res) => res.data),
    enabled: enabled && Boolean(month),
    staleTime: 0,
  });

// Everything that shows quota, dates or load once tasks are created.
const refreshAfterCreate = (queryClient) => {
  [
    "companyWorkDetails",
    "monthPlanHistory",
    "calendarData",
    "dailyLoad",
    "todayTasks",
    "tasks",
    "projectTasks",
    "projectDetails",
    "monthPlanPreview",
    "employees",
    "attention",
  ].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
};

/**
 * Decisions about work left in a package that should not be created:
 * "use-existing" { month, rowKey, taskId } counts an extra task in the package,
 * "not-needed" { month, rowKey, notNeeded } hides it for the month (or puts it back).
 */
export const useMonthPlanDecision = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, ...body }) => apiClient.post(`/calendar/month-plan/${action}`, body).then((res) => res.data),
    onSettled: () => refreshAfterCreate(queryClient),
  });
};

/**
 * One call creates one batch: { month, items, confirmPartial } (at most 150 tasks).
 * The server refuses a batch that leaves some of a client's work out unless
 * confirmPartial is true.
 */
export const useApplyMonthPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => apiClient.post("/calendar/month-plan/apply", body).then((res) => res.data),
    onSettled: () => refreshAfterCreate(queryClient),
  });
};
