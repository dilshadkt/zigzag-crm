import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../../api/client";
import { format } from "date-fns";

// --- Workload rebalance (admins) --------------------------------------------------

// A suggested schedule for one employee from today on. Nothing changes until
// it is applied. Main task deadlines move only with allowExtension=true.
// projectIds: only work in these projects may move; empty means all projects.
export const rebalancePreviewKey = ({ userId, allowExtension = false, projectIds = [] }) => [
  "rebalancePreview",
  userId,
  allowExtension,
  [...projectIds].sort().join(","),
];

export const useRebalancePreview = ({ userId, allowExtension = false, projectIds = [], enabled = true }) =>
  useQuery({
    queryKey: rebalancePreviewKey({ userId, allowExtension, projectIds }),
    queryFn: () =>
      apiClient
        .get("/calendar/rebalance/preview", {
          params: { userId, allowExtension, ...(projectIds.length ? { projectIds: projectIds.join(",") } : {}) },
        })
        .then((res) => res.data),
    enabled: enabled && Boolean(userId),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const useRebalanceHistory = ({ userId, enabled = true }) =>
  useQuery({
    queryKey: ["rebalanceHistory", userId],
    queryFn: () =>
      apiClient.get("/calendar/rebalance", { params: { userId, limit: 5 } }).then((res) => res.data),
    enabled: enabled && Boolean(userId),
    staleTime: 0,
  });

// Everything that shows dates or load after a rebalance is applied or undone.
const refreshAfterRebalance = (queryClient) => {
  [
    "calendarData",
    "dailyLoad",
    "rebalancePreview",
    "rebalanceHistory",
    "todayTasks",
    "employees",
    "employeesTodayStatus",
    "attention",
  ].forEach(
    (key) => queryClient.invalidateQueries({ queryKey: [key] })
  );
};

export const useApplyRebalance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => apiClient.post("/calendar/rebalance/apply", body).then((res) => res.data),
    onSuccess: () => refreshAfterRebalance(queryClient),
  });
};

export const useUndoRebalance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiClient.post(`/calendar/rebalance/${id}/undo`).then((res) => res.data),
    onSuccess: () => refreshAfterRebalance(queryClient),
  });
};

// New consolidated calendar data hook
export const useGetCalendarData = (date = new Date()) => {
  const dateObj = date instanceof Date ? date : new Date(date);
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1;

  return useQuery({
    queryKey: ["calendarData", format(dateObj, "yyyy-MM")],
    queryFn: () =>
      apiClient.get(`/calendar/data/${year}/${month}`).then((res) => res.data),
    staleTime: 15 * 1000,
  });
};

// Each person's open work per day against their daily task limit.
// from/to are YYYY-MM-DD; `items` adds each day's open tasks.
export const useGetDailyLoad = ({ userIds = [], from, to, items = false, enabled = true }) =>
  useQuery({
    queryKey: ["dailyLoad", userIds.join(","), from, to, items],
    queryFn: () =>
      apiClient
        .get("/calendar/load", {
          params: { userIds: userIds.join(","), from, to, ...(items ? { items: 1 } : {}) },
        })
        .then((res) => res.data),
    enabled: enabled && userIds.length > 0 && Boolean(from && to),
    staleTime: 15 * 1000,
  });

// Subtasks submitted, approved or sent back on each day (from/to: YYYY-MM-DD).
export const useGetActualWork = ({ from, to, enabled = true }) =>
  useQuery({
    queryKey: ["actualWork", from, to],
    queryFn: () => apiClient.get("/calendar/actual", { params: { from, to } }).then((res) => res.data),
    enabled: enabled && Boolean(from && to),
    staleTime: 15 * 1000,
  });

export const useGetEmployeeBirthdays =(date = new Date()) => {
  // Ensure date is a proper Date object
  const dateObj = date instanceof Date ? date : new Date(date);
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1; // JavaScript months are 0-indexed

  return useQuery({
    queryKey: ["employeeBirthdays", format(dateObj, "yyyy-MM")],
    queryFn: () =>
      apiClient
        .get(`/employee/birthdays/${year}/${month}`)
        .then((res) => res.data),
  });
};

export const useGetTasksDueThisMonth = (date = new Date()) => {
  // Ensure date is a proper Date object
  const dateObj = date instanceof Date ? date : new Date(date);
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1; // JavaScript months are 0-indexed

  return useQuery({
    queryKey: ["tasksDueThisMonth", format(dateObj, "yyyy-MM")],
    queryFn: () =>
      apiClient.get(`/tasks/month/${year}/${month}`).then((res) => res.data),
  });
};

export const useGetProjectsDueThisMonth = (date = new Date()) => {
  // Ensure date is a proper Date object
  const dateObj = date instanceof Date ? date : new Date(date);

  return useQuery({
    queryKey: ["projectsDueThisMonth", format(dateObj, "yyyy-MM")],
    queryFn: () =>
      apiClient
        .get(
          `/projects/due-this-month?date=${format(
            dateObj,
            "yyyy-MM-dd"
          )}&active=true`
        )
        .then((res) => res.data),
  });
};
