import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/client";
import { extensionFor } from "./capture";

const qs = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.append(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : "";
};

/** Files from the composer: { blob, kind, name, durationSec, mime }. */
const appendFiles = (form, attachments = []) => {
  const meta = [];
  attachments.forEach((a, index) => {
    let name = a.name || `${a.kind}-${index + 1}`;
    const ext = extensionFor(a.blob?.type || a.mime, a.kind);
    // The server reads the type from the extension, so it must be there
    if (ext && !name.toLowerCase().endsWith(ext) && !/\.[a-z0-9]{2,4}$/i.test(name)) name += ext;
    form.append("files", a.blob, name);
    meta.push({ kind: a.kind, name, durationSec: Math.round(a.durationSec || 0) });
  });
  form.append("meta", JSON.stringify(meta));
};

const errorMessage = (error, fallback) => error?.response?.data?.message || fallback;

export const supportApi = {
  list: async (params) => (await apiClient.get(`/support${qs(params)}`)).data,
  similar: async (q, type) => (await apiClient.get(`/support/similar${qs({ q, type })}`)).data,
  get: async (id) => (await apiClient.get(`/support/${id}`)).data,
  doneForMe: async () => (await apiClient.get("/support/done-for-me")).data,
  seen: async (id) => (await apiClient.post(`/support/${id}/seen`)).data,
  create: async ({ data, attachments, onProgress }) => {
    const form = new FormData();
    form.append("data", JSON.stringify(data));
    appendFiles(form, attachments);
    try {
      const response = await apiClient.post("/support", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 10 * 60 * 1000,
        onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
      });
      return response.data;
    } catch (error) {
      throw new Error(errorMessage(error, "The report could not be sent"));
    }
  },
  update: async (id, data) => {
    try {
      return (await apiClient.patch(`/support/${id}`, data)).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not save the change"));
    }
  },
  vote: async (id) => {
    try {
      return (await apiClient.post(`/support/${id}/vote`)).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not save your vote"));
    }
  },
  comment: async (id, { message, format, attachments, onProgress }) => {
    const form = new FormData();
    form.append("message", message || "");
    form.append("format", format || "text");
    appendFiles(form, attachments);
    try {
      return (
        await apiClient.post(`/support/${id}/comments`, form, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 10 * 60 * 1000,
          onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
        })
      ).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not send the reply"));
    }
  },
  remove: async (id) => {
    try {
      return (await apiClient.delete(`/support/${id}`)).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not delete the request"));
    }
  },
  fileBlob: async (id, fileId) =>
    (await apiClient.get(`/support/${id}/files/${fileId}`, { responseType: "blob", timeout: 5 * 60 * 1000 })).data,
};

export const useSupportList = (params) =>
  useQuery({
    queryKey: ["support", "list", params],
    queryFn: () => supportApi.list(params),
    placeholderData: (previous) => previous,
  });

export const useSupportRequest = (id) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["support", "detail", id],
    queryFn: async () => {
      const result = await supportApi.get(id);
      // Opening a Done request clears its "it is done" message on the dashboard
      queryClient.setQueryData(["support", "done"], (old) =>
        old ? { ...old, requests: (old.requests || []).filter((r) => r._id !== id) } : old
      );
      return result;
    },
    enabled: Boolean(id),
  });
};

/** Requests marked Done that this person reported or voted for and has not opened. */
export const useSupportDoneForMe = () =>
  useQuery({
    queryKey: ["support", "done"],
    queryFn: supportApi.doneForMe,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

export const useSimilarRequests = (q, type) =>
  useQuery({
    queryKey: ["support", "similar", q, type],
    queryFn: () => supportApi.similar(q, type),
    enabled: String(q || "").trim().length >= 4,
    staleTime: 30_000,
  });

/** Refreshes the list and puts a returned request straight into its detail cache. */
const useRefresh = () => {
  const queryClient = useQueryClient();
  return (result) => {
    if (result?.request?._id) queryClient.setQueryData(["support", "detail", result.request._id], result);
    queryClient.invalidateQueries({ queryKey: ["support", "list"] });
    queryClient.invalidateQueries({ queryKey: ["support", "similar"] });
  };
};

export const useCreateSupportRequest = () => {
  const refresh = useRefresh();
  return useMutation({ mutationFn: supportApi.create, onSuccess: refresh });
};

export const useUpdateSupportRequest = (id) => {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (data) => supportApi.update(id, data), onSuccess: refresh });
};

export const useSupportComment = (id) => {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (payload) => supportApi.comment(id, payload), onSuccess: refresh });
};

export const useSupportVote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => supportApi.vote(id),
    onSuccess: (_result, id) => {
      queryClient.invalidateQueries({ queryKey: ["support", "list"] });
      queryClient.invalidateQueries({ queryKey: ["support", "similar"] });
      queryClient.invalidateQueries({ queryKey: ["support", "detail", id] });
    },
  });
};

export const useDeleteSupportRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => supportApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["support"] }),
  });
};
