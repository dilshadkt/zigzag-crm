import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import apiClient from "../../api/client";

const KEY = "task-requests";
const URL = "/task-requests";
const get = (path, params) => apiClient.get(`${URL}${path}`, { params }).then((r) => r.data);
const post = (path, data = {}) => apiClient.post(`${URL}${path}`, data).then((r) => r.data);

export const errorText = (error) => (typeof error === "string" ? error : error?.message) || "Something went wrong";

export const useRequestOptions = (enabled = true) =>
  useQuery({ queryKey: [KEY, "options"], queryFn: () => get("/options"), enabled, staleTime: 60 * 1000 });
export const usePeople = (enabled = true) =>
  useQuery({ queryKey: [KEY, "people"], queryFn: () => get("/people"), enabled, staleTime: 5 * 60 * 1000, select: (d) => d.people });

export const useMyRequests = (page) =>
  useQuery({ queryKey: [KEY, "mine", page], queryFn: () => get("/mine", { page }), placeholderData: (prev) => prev });
export const useReviewRequests = (params, enabled = true) =>
  useQuery({ queryKey: [KEY, "review", params], queryFn: () => get("/review", params), enabled, placeholderData: (prev) => prev, retry: false });
export const useRequest = (id) => useQuery({ queryKey: [KEY, "one", id], queryFn: () => get(`/${id}`), enabled: Boolean(id), retry: false });

/** Existing work like the one being typed. `work` null: not enough to go on yet. */
export const useSimilarWork = (work) =>
  useQuery({
    queryKey: [KEY, "matches", work],
    queryFn: () => post("/matches", work),
    enabled: Boolean(work),
    staleTime: 30 * 1000,
    retry: false,
    select: (d) => d.matches,
  });

/** Name and warnings for a filled-in form. `form` null: not complete yet. */
export const usePreview = (form) =>
  useQuery({ queryKey: [KEY, "preview", form], queryFn: () => post("/preview", form), enabled: Boolean(form), retry: false, placeholderData: (prev) => (form ? prev : undefined) });

const useWrite = (fn, success, alsoTasks = false) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      // An approval adds a task, so every task list and calendar is out of date
      if (alsoTasks) queryClient.invalidateQueries();
      else queryClient.invalidateQueries({ queryKey: [KEY] });
      toast.success(success);
      return data;
    },
    onError: (error) => {
      // Shown in the form, with the work it found
      if (error?.code !== "SIMILAR_WORK") toast.error(errorText(error));
    },
  });
};

export const useSaveRequest = () =>
  useWrite(({ id, data }) => (id ? apiClient.put(`${URL}/${id}`, data).then((r) => r.data) : post("", data)), "Request sent");
export const useWithdrawRequest = () => useWrite((id) => post(`/${id}/withdraw`), "Request withdrawn");
export const useApproveRequest = () => useWrite(({ id, data }) => post(`/${id}/approve`, data), "Approved. The task is ready", true);
export const useLinkRequest = () => useWrite(({ id, data }) => post(`/${id}/link`, data), "Linked to the existing task");
export const useRejectRequest = () => useWrite(({ id, data }) => post(`/${id}/reject`, data), "Request rejected");
