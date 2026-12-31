import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import apiClient from "../../api/client";

const KEY = "kpi";
const URL = "/kpi";
const get = (path, params) => apiClient.get(`${URL}${path}`, { params }).then((r) => r.data);
const post = (path, data = {}) => apiClient.post(`${URL}${path}`, data).then((r) => r.data);
const put = (path, data = {}) => apiClient.put(`${URL}${path}`, data).then((r) => r.data);

export const errorText = (error) => (typeof error === "string" ? error : error?.message) || "Something went wrong";

const ONCE = { retry: false, refetchOnWindowFocus: false };
/** What is waiting for me. Also says whether KPI is in use and what I may do. */
export const useKpiWaiting = (enabled = true) =>
  useQuery({ queryKey: [KEY, "waiting"], queryFn: () => get("/waiting"), enabled, staleTime: 5 * 60 * 1000, ...ONCE });
export const useSetup = () => useQuery({ queryKey: [KEY, "setup"], queryFn: () => get("/setup"), staleTime: 60 * 1000, ...ONCE });
export const useReviews = (month) => useQuery({ queryKey: [KEY, "reviews", month], queryFn: () => get("/reviews", { month }), placeholderData: (prev) => prev, ...ONCE });
export const useReview = (employee, month) => useQuery({ queryKey: [KEY, "review", employee, month], queryFn: () => get(`/reviews/${employee}`, { month }), enabled: Boolean(employee), ...ONCE });
export const useReviewScore = (employee, month, enabled) =>
  useQuery({ queryKey: [KEY, "score", employee, month], queryFn: () => get(`/reviews/${employee}`, { month, brief: 1 }), enabled, staleTime: 10 * 60 * 1000, ...ONCE });
export const useMyKpi = (month) => useQuery({ queryKey: [KEY, "me", month], queryFn: () => get("/me", { month }), ...ONCE });
export const useAdjustments = (params) => useQuery({ queryKey: [KEY, "adjustments", params], queryFn: () => get("/adjustments", params), placeholderData: (prev) => prev, ...ONCE });
export const useParity = (month, enabled) => useQuery({ queryKey: [KEY, "parity", month], queryFn: () => get("/parity", { month }), enabled, ...ONCE });
export const useComplexity = (task, enabled) => useQuery({ queryKey: [KEY, "complexity", task], queryFn: () => get(`/tasks/${task}/complexity`), enabled: Boolean(task) && enabled, ...ONCE });
export const useAdjustmentPreview = (form) =>
  useQuery({ queryKey: [KEY, "adjustment-preview", form], queryFn: () => post("/adjustments/preview", form), enabled: Boolean(form), ...ONCE });
export const useAllocationPreview = (form) =>
  useQuery({ queryKey: [KEY, "allocation-preview", form], queryFn: () => post("/allocations/preview", form), enabled: Boolean(form), placeholderData: (prev) => (form ? prev : undefined), ...ONCE });

const useWrite = (fn, success, { quiet } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, args) => {
      queryClient.invalidateQueries({ queryKey: [KEY] });
      if (data?.warning) toast(data.warning, { duration: 8000 });
      const message = typeof success === "function" ? success(args, data) : success;
      if (message) toast.success(message);
    },
    onError: (error) => {
      if (!quiet?.(error)) toast.error(errorText(error), { duration: 6000 });
    },
  });
};

/** kind: metrics | templates | allocations */
export const useSaveItem = (kind) => useWrite(({ id, data }) => (id ? put(`/${kind}/${id}`, data) : post(`/${kind}`, data)), "Draft saved");
const DONE = { submit: "Sent for approval", archive: "Archived", duplicate: "Copied as a draft" };
export const useItemAction = (kind) =>
  useWrite(({ id, action, data }) => (action === "delete" ? apiClient.delete(`${URL}/${kind}/${id}`).then((r) => r.data) : post(`/${kind}/${id}/${action}`, data)), ({ action, data }) => (action === "delete" ? "Draft deleted" : action === "decide" ? (data.approve ? "Approved" : "Sent back") : DONE[action]));
export const useSaveSettings = () => useWrite((data) => put("/settings", data), "Settings saved");
export const useSetMode = () => useWrite((data) => post("/settings/mode", data), "Mode changed");
export const useSeed = () => useWrite(() => post("/seed"), (_, d) => `${d.templates} templates and ${d.metrics} KPIs added as drafts`);

export const useSaveEntries = () => useWrite(({ employee, data }) => put(`/reviews/${employee}/entries`, data), "Saved");
const REVIEWED = { submit: "Review sent", calibrate: "Calibrated", approve: "Approved. The month is locked", return: "Sent back", reopen: "Reopened", answer: "Answer sent" };
export const useReviewAction = () => useWrite(({ employee, action, data }) => post(`/reviews/${employee}/${action}`, data), ({ action }) => REVIEWED[action]);
export const useMyAction = () => useWrite(({ action, data }) => post(`/me/${action}`, data), ({ action }) => (action === "appeal" ? "Appeal sent" : "Confirmed"));

export const useCreateAdjustment = () => useWrite((data) => post("/adjustments", data), "Sent for approval", { quiet: (error) => error?.same });
const ADJUSTED = { withdraw: "Withdrawn", reverse: "Reversed", appeal: "Appeal sent", answer: "Answer sent" };
export const useAdjustmentAction = () => useWrite(({ id, action, data }) => post(`/adjustments/${id}/${action}`, data), ({ action, data }) => ADJUSTED[action] || (data.approve ? "Approved" : "Rejected"));
export const useSetComplexity = () => useWrite(({ task, band }) => put(`/tasks/${task}/complexity`, { band }), "Complexity saved");
