import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import apiClient from "../../api/client";
import { errorText } from "../kpi/api";

const KEY = "incentives";
const URL = "/incentives";
const get = (path, params) => apiClient.get(`${URL}${path}`, { params }).then((r) => r.data);
const send = (method, path, data) => apiClient[method](`${URL}${path}`, data).then((r) => r.data);
const ONCE = { retry: false, refetchOnWindowFocus: false };

/** What is waiting for me. Also says whether incentives are in use and what I may do. */
export const useIncentivesWaiting = (enabled = true) => useQuery({ queryKey: [KEY, "waiting"], queryFn: () => get("/waiting"), enabled, staleTime: 5 * 60 * 1000, ...ONCE });
export const useIncentiveSetup = (enabled = true) => useQuery({ queryKey: [KEY, "setup"], queryFn: () => get("/setup"), enabled, ...ONCE });
export const useSales = (params) => useQuery({ queryKey: [KEY, "sales", params], queryFn: () => get("/sales", params), placeholderData: (prev) => prev, ...ONCE });
export const useMonth = (month) => useQuery({ queryKey: [KEY, "month", month], queryFn: () => get(`/months/${month}`), enabled: Boolean(month), ...ONCE });
export const useMine = (month) => useQuery({ queryKey: [KEY, "me", month], queryFn: () => get("/me", { month }), ...ONCE });

const useWrite = (fn, success) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, args) => {
      queryClient.invalidateQueries({ queryKey: [KEY] });
      if (data?.warning) toast(data.warning, { duration: 8000 });
      const message = typeof success === "function" ? success(args, data) : success;
      if (message) toast.success(message);
    },
    onError: (error) => toast.error(errorText(error), { duration: 6000 }),
  });
};

export const useSaveSettings = () => useWrite((data) => send("put", "/settings", data), "Saved");
export const useSetMode = () => useWrite((data) => send("post", "/settings/mode", data), "Mode changed");
export const useSaveRule = () => useWrite(({ id, data }) => (id ? send("put", `/rules/${id}`, data) : send("post", "/rules", data)), "Draft saved");
export const useAddTelecallerRule = () => useWrite(() => send("post", "/rules/telecaller"), "Added as a draft. Choose who it is for, then send it for approval");
const RULE_DONE = { submit: "Sent for approval", archive: "Stopped", delete: "Draft deleted" };
export const useRuleAction = () => useWrite(({ id, action, data }) => (action === "delete" ? send("delete", `/rules/${id}`) : send("post", `/rules/${id}/${action}`, data)), ({ action, data }) => RULE_DONE[action] || (data.approve ? "Approved" : "Sent back"));

export const useSetOwners = () => useWrite(({ sale, data }) => send("put", `/sales/${sale.source}/${sale.sourceId}/owners`, data), "Saved");
export const useCheckPayment = () => useWrite(({ sale, data }) => send("put", `/sales/${sale.source}/${sale.sourceId}/check`, data), ({ data }) => (data.status === "cleared" ? "Marked as cleared" : "Marked as not cleared"));
export const useRefund = () => useWrite(({ sale, data, remove }) => (remove ? send("delete", `/sales/${sale.source}/${sale.sourceId}/refunds/${remove}`) : send("post", `/sales/${sale.source}/${sale.sourceId}/refunds`, data)), ({ remove }) => (remove ? "Refund removed" : "Refund recorded"));
export const useBulkSales = () => useWrite((data) => send("post", "/sales/bulk", data), (args, d) => (args.action === "none" ? `${d.done} marked as no commission` : d.done ? `${d.done} marked as cleared` : ""));

const MONTH_DONE = { reconcile: "Sent for review", review: "Reviewed, sent for approval", approve: "Approved", return: "Sent back", reopen: "Reopened", answer: "Answer sent" };
export const useMonthAction = () => useWrite(({ month, action, data }) => send("post", `/months/${month}/${action}`, data), ({ action }) => MONTH_DONE[action]);
export const useAppeal = () => useWrite((data) => send("post", "/me/appeal", data), "Question sent");
