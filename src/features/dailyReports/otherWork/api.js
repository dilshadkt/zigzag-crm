import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import apiClient from "../../../api/client";
import { errorText } from "../../taskRequests/api";

// Under the daily reports key, so a change brings the open report up to date as well
const KEY = "daily-reports";
const URL = "/other-work";
const get = (path, params) => apiClient.get(`${URL}${path}`, { params }).then((r) => r.data);
const post = (path, data = {}) => apiClient.post(`${URL}${path}`, data).then((r) => r.data);
const keep = (prev) => prev;

export const useMyOtherWork = (page, enabled = true) => useQuery({ queryKey: [KEY, "other", "mine", page], queryFn: () => get("/mine", { page }), enabled, placeholderData: keep });
export const useOtherToReview = (params) => useQuery({ queryKey: [KEY, "other", "review", params], queryFn: () => get("/review", params), placeholderData: keep });
export const useOtherOne = (id) => useQuery({ queryKey: [KEY, "other", "one", id], queryFn: () => get(`/${id}`), enabled: Boolean(id), retry: false });
export const useCash = (params) => useQuery({ queryKey: [KEY, "other", "cash", params], queryFn: () => get("/cash", params), placeholderData: keep });
/** Tasks and entries like the one being typed. `work` null: too little to go on. */
export const useSimilar = (work) => useQuery({ queryKey: [KEY, "other", "similar", work], queryFn: () => post("/similar", work), enabled: Boolean(work), staleTime: 30 * 1000, retry: false });

const useWrite = (fn, success, alsoTasks = false) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, input) => {
      // An approval adds finished work and points, so lists and scores are out of date.
      // The open report form is left alone: reading it again would lose what was typed.
      const keepForm = (q) => !(q.queryKey[0] === KEY && q.queryKey[1] === "day");
      queryClient.invalidateQueries(alsoTasks ? { predicate: keepForm } : { queryKey: [KEY], predicate: keepForm });
      toast.success(typeof success === "function" ? success(data, input) : success);
    },
    onError: (error) => {
      // Shown in the form with what was found
      if (!["SIMILAR_WORK", "TIME_OVER"].includes(error?.code)) toast.error(errorText(error));
      queryClient.invalidateQueries({ queryKey: [KEY, "other", "one"] });
    },
  });
};
export const useSaveOther = () =>
  useWrite(({ id, data }) => (id ? apiClient.put(`${URL}/${id}`, data).then((r) => r.data) : post("", data)), (_, { data }) => (data.mode === "link" ? "Linked to the existing task" : "Sent for approval"));
export const useWithdrawOther = () => useWrite((id) => post(`/${id}/withdraw`), "Removed");
export const useDecideOther = () => useWrite(({ id, ...data }) => post(`/${id}/decide`, data), (data, { type }) => (type === "approve" ? `Approved. ${data.points} points added` : "Saved"), true);
export const useConfirmCash = () => useWrite(({ id, note }) => post(`/${id}/confirm-cash`, { note }), "Confirmed");
