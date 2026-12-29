import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import apiClient from "../../../api/client";
import { errorText } from "../../taskRequests/api";

const KEY = "management-reports";
const URL = "/management-reports";
const get = (path, params) => apiClient.get(`${URL}${path}`, { params }).then((r) => r.data);
const post = (path, data = {}) => apiClient.post(`${URL}${path}`, data).then((r) => r.data);
const put = (path, data = {}) => apiClient.put(`${URL}${path}`, data).then((r) => r.data);
const keep = (prev) => prev;

export const useOverview = (enabled = true) => useQuery({ queryKey: [KEY, "overview"], queryFn: () => get(""), enabled });
export const useHistory = (params) => useQuery({ queryKey: [KEY, "history", params], queryFn: () => get("/history", params), placeholderData: keep });
export const useSentReport = (id) => useQuery({ queryKey: [KEY, "one", id], queryFn: () => get(`/${id}`), enabled: Boolean(id), retry: false });
/** The form with its figures. Not read again while somebody writes in it. */
export const useWriting = (target) =>
  useQuery({ queryKey: [KEY, "write", target], queryFn: () => get("/write", target), enabled: Boolean(target), retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false });
export const useForms = () => useQuery({ queryKey: [KEY, "templates"], queryFn: () => get("/templates") });
export const useActions = (params) => useQuery({ queryKey: [KEY, "actions", params], queryFn: () => get("/actions", params), placeholderData: keep });
export const useRisks = () => useQuery({ queryKey: [KEY, "risks"], queryFn: () => get("/risks") });
export const useOptions = (enabled = true) => useQuery({ queryKey: [KEY, "options"], queryFn: () => get("/options"), enabled, staleTime: 60 * 1000 });

const useWrite = (fn, success) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [KEY], predicate: (q) => q.queryKey[1] !== "write" });
      queryClient.invalidateQueries({ queryKey: ["daily-reports", "me"] }); // the counts on the tabs
      toast.success(success);
    },
    onError: (error) => {
      toast.error(errorText(error));
      queryClient.invalidateQueries({ queryKey: [KEY, "one"] });
    },
  });
};
export const useSaveDraft = () => useWrite((data) => put("/draft", data), "Saved. Nobody sees it until you send it");
export const useSendManagement = () => useWrite((data) => post("", data), "Report sent");
export const useReviewManagement = () => useWrite(({ id, kind, ...data }) => post(`/${id}/${kind}`, data), "Saved");
export const useSaveForm = () => useWrite(({ id, ...data }) => (id ? put(`/templates/${id}`, data) : post("/templates", data)), "Report form saved");
export const useSaveSettings = () => useWrite((data) => put("/settings", data), "Limits saved");
export const useAddAction = () => useWrite((data) => post("/actions", data), "Saved");
export const useChangeAction = () => useWrite(({ id, ...data }) => put(`/actions/${id}`, data), "Changed");
export const useFinishAction = () => useWrite(({ id, ...data }) => post(`/actions/${id}/close`, data), "Saved");
export const useSaveRisk = () => useWrite(({ id, ...data }) => (id ? put(`/risks/${id}`, data) : post("/risks", data)), "Saved");
