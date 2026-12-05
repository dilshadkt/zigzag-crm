import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attendanceApi } from "../api/attendanceApi";
import socketService from "../../../services/socketService";

const patchAttendanceRecordInCache = (queryClient, attendance) => {
  if (!attendance?._id) return;
  const recordId = String(attendance._id);

  const patchList = (old) => {
    if (!old) return old;
    const lists = ["report", "attendance"];
    for (const key of lists) {
      if (!Array.isArray(old[key])) continue;
      return {
        ...old,
        [key]: old[key].map((row) =>
          String(row._id) === recordId ? { ...row, ...attendance } : row
        ),
      };
    }
    return old;
  };

  queryClient.setQueriesData({ queryKey: ["dailyReport"] }, patchList);
  queryClient.setQueriesData({ queryKey: ["dateRangeReport"] }, patchList);
  queryClient.setQueriesData({ queryKey: ["employeeAttendance"] }, patchList);
};

const invalidateAttendanceQueries = async (queryClient, attendance) => {
  patchAttendanceRecordInCache(queryClient, attendance);
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["dailyReport"] }),
    queryClient.invalidateQueries({ queryKey: ["dateRangeReport"] }),
    queryClient.invalidateQueries({ queryKey: ["employeeAttendance"] }),
    queryClient.invalidateQueries({ queryKey: ["attendanceStatus"] }),
    queryClient.invalidateQueries({ queryKey: ["currentStatus"] }),
    queryClient.invalidateQueries({ queryKey: ["pendingCorrectionRequests"] }),
  ]);
  await Promise.all([
    queryClient.refetchQueries({ queryKey: ["dailyReport"] }),
    queryClient.refetchQueries({ queryKey: ["dateRangeReport"] }),
    queryClient.refetchQueries({ queryKey: ["pendingCorrectionRequests"] }),
  ]);
};

export const usePendingCorrectionRequests = (enabled = false) => {
  return useQuery({
    queryKey: ["pendingCorrectionRequests"],
    queryFn: () => attendanceApi.getPendingCorrections(),
    enabled,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
};

export const useUpdateAttendance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ attendanceId, data }) =>
      attendanceApi.updateAttendance(attendanceId, data),
    onSuccess: (data) => invalidateAttendanceQueries(queryClient, data?.attendance),
  });
};

export const useRequestAttendanceCorrection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ attendanceId, data }) =>
      attendanceApi.requestCorrection(attendanceId, data),
    onSuccess: () => invalidateAttendanceQueries(queryClient),
  });
};

export const useReviewAttendanceCorrection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ attendanceId, data }) =>
      attendanceApi.reviewCorrection(attendanceId, data),
    onSuccess: (data) => invalidateAttendanceQueries(queryClient, data?.attendance),
  });
};

// The API's own message ("You already sent an overtime request today", ...)
export const apiErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

export const useRequestOvertime = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => attendanceApi.requestOvertime(data),
    onSuccess: (data) => {
      // The after-hours popup reads the request from the status query
      queryClient.setQueryData(["attendanceStatus"], (current) =>
        current ? { ...current, overtimeRequest: data?.overtimeRequest } : current
      );
      queryClient.invalidateQueries({ queryKey: ["attendanceStatus"] });
    },
  });
};

export const usePendingOvertimeRequests = (enabled = false) => {
  const queryClient = useQueryClient();
  // A new request shows up at once instead of on the next minute's poll
  useEffect(() => {
    if (!enabled) return undefined;
    const handle = (notification) => {
      if (notification?.type === "overtime_request") {
        queryClient.invalidateQueries({ queryKey: ["pendingOvertimeRequests"] });
      }
    };
    socketService.onNewNotification(handle);
    return () => socketService.offNewNotification(handle);
  }, [enabled, queryClient]);

  return useQuery({
    queryKey: ["pendingOvertimeRequests"],
    queryFn: () => attendanceApi.getOvertimeRequests("pending"),
    enabled,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
};

export const useReviewOvertimeRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, data }) => attendanceApi.reviewOvertime(requestId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pendingOvertimeRequests"] });
    },
  });
};
