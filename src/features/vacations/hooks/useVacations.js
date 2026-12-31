import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getEmployeeVacations,
  getCompanyVacations,
  getVacationsCalendar,
  updateVacationStatusApi,
  updateVacationRequestApi,
  createVacationRequestApi,
  updateMyVacationRequestApi,
  cancelMyVacationRequestApi,
  checkAvailabilityApi,
  getOverlappingTasksApi,
  notifyReporterApi,
  getLeaveCoverApi,
  applyLeaveCoverApi,
  undoLeaveCoverApi,
  uploadMedicalDocumentApi,
  rejectMedicalDocumentApi,
  getWorkedDayApi,
} from "../api/vacationApi";

export const useGetEmployeeVacations = (employeeId, month, year, options = {}) => {
  return useQuery({
    queryKey: ["employeeVacations", employeeId, month, year, !!options.includePending],
    queryFn: () => getEmployeeVacations(employeeId, month, year, options),
    enabled: !!employeeId,
  });
};

export const useGetCompanyVacations = (month, year, enabled = true) => {
  return useQuery({
    queryKey: ["companyVacations", month, year],
    queryFn: () => getCompanyVacations(month, year),
    enabled,
    staleTime: 15 * 1000,
    placeholderData: (previousData) => previousData,
  });
};

export const useGetVacationsCalendar = (month, year, enabled = true) => {
  return useQuery({
    queryKey: ["vacationsCalendar", month, year],
    queryFn: () => getVacationsCalendar(month, year),
    enabled: enabled && !!month && !!year,
    staleTime: 15 * 1000,
    placeholderData: (previousData) => previousData,
  });
};

export const useUpdateVacationStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateVacationStatusApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

export const useUpdateVacationRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateVacationRequestApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

// A leave's status or dates decide what clashes with it and whether its cover can be undone
function refreshVacationQueries(queryClient) {
  [
    "vacations",
    "myVacations",
    "vacationsCalendar",
    "companyVacations",
    "employeeVacations",
    "overlappingTasks",
    "leaveCover",
    "departmentConflicts",
    "attention",
    "dailyLoad",
    "capacity",
  ].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
}

// What the records say about the day a comp-off is claimed for
export const useWorkedDay = ({ date, employeeId, excludeId }) =>
  useQuery({
    queryKey: ["workedDay", date, employeeId, excludeId],
    queryFn: () =>
      getWorkedDayApi({ date, employeeId: employeeId || undefined, excludeId: excludeId || undefined }),
    enabled: Boolean(date),
    retry: false,
  });

export const useUploadMedicalDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadMedicalDocumentApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

export const useRejectMedicalDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: rejectMedicalDocumentApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

export const useUpdateMyVacationRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMyVacationRequestApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

export const useCancelMyVacationRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelMyVacationRequestApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

export const useCreateVacationRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createVacationRequestApi,
    onSuccess: () => refreshVacationQueries(queryClient),
  });
};

export const useCheckAvailability = () => {
  return useMutation({
    mutationFn: ({ checks, excludeTaskId }) =>
      checkAvailabilityApi(checks, excludeTaskId),
  });
};

export const useGetOverlappingTasks = (vacationId) => {
  return useQuery({
    queryKey: ["overlappingTasks", vacationId],
    queryFn: () => getOverlappingTasksApi(vacationId),
    enabled: !!vacationId,
  });
};

export const useLeaveCover = (vacationId, enabled = true) =>
  useQuery({
    queryKey: ["leaveCover", vacationId],
    queryFn: () => getLeaveCoverApi(vacationId),
    enabled: Boolean(vacationId) && enabled,
    retry: false,
  });

export const useApplyLeaveCover = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: applyLeaveCoverApi,
    onSuccess: (data, { vacationId }) => {
      queryClient.setQueryData(["leaveCover", vacationId], {
        success: true,
        cover: data.cover,
        history: data.history,
        meetings: queryClient.getQueryData(["leaveCover", vacationId])?.meetings,
      });
      queryClient.invalidateQueries({ queryKey: ["capacity"] });
      queryClient.invalidateQueries({ queryKey: ["dailyLoad"] });
      queryClient.invalidateQueries({ queryKey: ["overlappingTasks", vacationId] });
      queryClient.invalidateQueries({ queryKey: ["departmentConflicts"] });
      queryClient.invalidateQueries({ queryKey: ["calendarData"] });
      queryClient.invalidateQueries({ queryKey: ["attention"] });
    },
    // Something changed meanwhile: the server sends fresh suggestions
    onError: (err, { vacationId }) => {
      if (err?.cover) {
        queryClient.setQueryData(["leaveCover", vacationId], (prev) => ({ ...(prev || {}), cover: err.cover }));
      }
    },
  });
};

// Puts back what one applied cover changed (where still safe)
export const useUndoLeaveCover = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: undoLeaveCoverApi,
    onSuccess: (data, { vacationId }) => {
      queryClient.setQueryData(["leaveCover", vacationId], {
        success: true,
        cover: data.cover,
        history: data.history,
        meetings: queryClient.getQueryData(["leaveCover", vacationId])?.meetings,
      });
      queryClient.invalidateQueries({ queryKey: ["capacity"] });
      queryClient.invalidateQueries({ queryKey: ["overlappingTasks", vacationId] });
      queryClient.invalidateQueries({ queryKey: ["departmentConflicts"] });
      queryClient.invalidateQueries({ queryKey: ["calendarData"] });
      queryClient.invalidateQueries({ queryKey: ["attention"] });
      queryClient.invalidateQueries({ queryKey: ["dailyLoad"] });
    },
    onError: (_err, { vacationId }) => {
      queryClient.invalidateQueries({ queryKey: ["leaveCover", vacationId] });
    },
  });
};

export const useNotifyReporter = () => {
  return useMutation({
    mutationFn: ({ vacationId, taskId }) => notifyReporterApi({ vacationId, taskId }),
  });
};
