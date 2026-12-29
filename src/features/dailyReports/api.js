import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import apiClient from "../../api/client";
import { errorText } from "../taskRequests/api";

const KEY = "daily-reports";
const URL = "/daily-reports";
const get = (path, params) => apiClient.get(`${URL}${path}`, { params }).then((r) => r.data);
const post = (path, data = {}) => apiClient.post(`${URL}${path}`, data).then((r) => r.data);
const keep = (prev) => prev;

/** What is waiting for me: a report to send, a question, things to do, reports to review. */
export const useWaiting = (enabled = true) => useQuery({ queryKey: [KEY, "me"], queryFn: () => get("/me"), enabled, retry: false, staleTime: 30 * 1000 });
/** My day, filled in from my tasks. Read again each time the form opens. */
export const useMyDay = (day) =>
  useQuery({ queryKey: [KEY, "day", day], queryFn: () => get("/day", { day }), enabled: Boolean(day), retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false });
export const useMyReports = (page) => useQuery({ queryKey: [KEY, "mine", page], queryFn: () => get("/mine", { page }), placeholderData: keep });
export const useMyActions = (done) => useQuery({ queryKey: [KEY, "actions", done], queryFn: () => get("/actions", done ? { done: 1 } : {}) });
export const useTeamDay = (day) => useQuery({ queryKey: [KEY, "team", day], queryFn: () => get("/team", { day: day || undefined }), placeholderData: keep });
export const useUnfinished = (params) => useQuery({ queryKey: [KEY, "exceptions", params], queryFn: () => get("/exceptions", params), placeholderData: keep });
export const fetchUnfinished = (params) => get("/exceptions", { ...params, export: 1 });
export const useSummary = (params) => useQuery({ queryKey: [KEY, "summary", params], queryFn: () => get("/summary", params), placeholderData: keep });
export const useReport = (id) => useQuery({ queryKey: [KEY, "one", id], queryFn: () => get(`/${id}`), enabled: Boolean(id), retry: false });

const useWrite = (fn, success, alsoTasks) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, input) => {
      // A new date or person changes the task, so every task list is out of date
      if (alsoTasks?.(input)) queryClient.invalidateQueries();
      else queryClient.invalidateQueries({ queryKey: [KEY], predicate: (q) => q.queryKey[1] !== "day" });
      toast.success(typeof success === "function" ? success(data) : success);
    },
    onError: (error) => {
      toast.error(errorText(error));
      // Somebody else was faster: show how it stands now
      queryClient.invalidateQueries({ queryKey: [KEY, "one"] });
    },
  });
};

export const useSendReport = () => useWrite((data) => post("", data), "Report sent");
export const useAcknowledge = () => useWrite(({ id, revision }) => post(`/${id}/acknowledge`, { revision }), "Marked as received");
export const useMarkReviewed = () => useWrite(({ id, ...data }) => post(`/${id}/review`, data), "Report reviewed");
export const useDecide = () =>
  useWrite(({ id, row, ...data }) => post(`/${id}/exceptions/${row}/decide`, data), "Saved", ({ type }) => type === "reschedule" || type === "reassign");
export const useAnswer = () => useWrite(({ id, row, ...data }) => post(`/${id}/exceptions/${row}/answer`, data), "Answer sent");
export const useCloseAction = () => useWrite(({ id, row, ...data }) => post(`/${id}/exceptions/${row}/done`, data), "Marked as done");
export const useFinishDepartment = () =>
  useWrite(
    ({ id, ...data }) => post(`/departments/${id}/finish`, data),
    (d) => (d.left ? `Summary saved. ${d.left} unfinished ${d.left === 1 ? "task still needs" : "tasks still need"} a decision` : "Day finished and sent to management")
  );
