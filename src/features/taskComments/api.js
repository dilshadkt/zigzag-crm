import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/client";
import socketService from "../../services/socketService";
import { extensionFor } from "../support/capture";

const errorMessage = (error, fallback) => error?.response?.data?.message || fallback;

/** Files from the composer: { file, kind, name }. */
const appendFiles = (form, attachments = []) => {
  const meta = [];
  attachments.forEach((a, index) => {
    let name = a.name || `${a.kind}-${index + 1}`;
    const ext = extensionFor(a.file?.type, a.kind);
    // The server reads the type from the extension, so it must be there
    if (ext && !/\.[a-z0-9]{2,5}$/i.test(name)) name += ext;
    form.append("files", a.file, name);
    meta.push({ kind: a.kind, name });
  });
  form.append("meta", JSON.stringify(meta));
};

export const taskCommentsApi = {
  list: async (taskId, before) =>
    (await apiClient.get(`/task-comments/task/${taskId}`, { params: before ? { before } : {} })).data,
  summary: async (taskId) => (await apiClient.get(`/task-comments/task/${taskId}/summary`)).data,
  people: async (taskId) => (await apiClient.get(`/task-comments/task/${taskId}/people`)).data,
  create: async (taskId, { message, subTask, attachments, onProgress }) => {
    const form = new FormData();
    form.append("message", message || "");
    if (subTask) form.append("subTask", subTask);
    appendFiles(form, attachments);
    try {
      return (
        await apiClient.post(`/task-comments/task/${taskId}`, form, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 10 * 60 * 1000,
          onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
        })
      ).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not send the comment"));
    }
  },
  update: async (commentId, message) => {
    try {
      return (await apiClient.patch(`/task-comments/${commentId}`, { message })).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not save the comment"));
    }
  },
  remove: async (commentId) => {
    try {
      return (await apiClient.delete(`/task-comments/${commentId}`)).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not delete the comment"));
    }
  },
  read: async (taskId) => (await apiClient.post(`/task-comments/task/${taskId}/read`)).data,
  follow: async (taskId, following) => {
    try {
      return (await apiClient.post(`/task-comments/task/${taskId}/follow`, { following })).data;
    } catch (error) {
      throw new Error(errorMessage(error, "Could not change following"));
    }
  },
  fileBlob: async (commentId, fileId) =>
    (await apiClient.get(`/task-comments/${commentId}/files/${fileId}`, { responseType: "blob", timeout: 5 * 60 * 1000 })).data,
};

const keys = {
  all: (taskId) => ["taskComments", String(taskId)],
  list: (taskId) => ["taskComments", String(taskId), "list"],
  summary: (taskId) => ["taskComments", String(taskId), "summary"],
  people: (taskId) => ["taskComments", String(taskId), "people"],
};

/** Counts for the Comments button and the subtask rows. */
export const useTaskCommentSummary = (taskId) =>
  useQuery({
    queryKey: keys.summary(taskId),
    queryFn: () => taskCommentsApi.summary(taskId),
    enabled: Boolean(taskId),
    staleTime: 30 * 1000,
  });

/**
 * The thread, newest page first loaded; loadOlder() adds the page before it.
 * Only fetched while the panel is open.
 */
export const useTaskComments = (taskId, enabled) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: keys.list(taskId),
    queryFn: async () => {
      const fresh = await taskCommentsApi.list(taskId);
      // Keep older pages the reader already opened above the newest one
      const current = queryClient.getQueryData(keys.list(taskId));
      const firstFresh = fresh.comments[0];
      if (!current?.olderLoaded || !firstFresh) return fresh;
      const older = current.comments.filter((c) => new Date(c.createdAt) < new Date(firstFresh.createdAt));
      return older.length ? { ...fresh, comments: [...older, ...fresh.comments], olderLoaded: true } : fresh;
    },
    enabled: Boolean(taskId) && enabled,
  });
  const [olderLoading, setOlderLoading] = useState(false);

  const loadOlder = async () => {
    const data = queryClient.getQueryData(keys.list(taskId));
    const first = data?.comments?.[0];
    if (!first || olderLoading) return;
    setOlderLoading(true);
    try {
      const older = await taskCommentsApi.list(taskId, first.createdAt);
      queryClient.setQueryData(keys.list(taskId), (current) =>
        current
          ? { ...current, comments: [...older.comments, ...current.comments], hasMore: older.hasMore, olderLoaded: true }
          : current
      );
    } finally {
      setOlderLoading(false);
    }
  };

  return { ...query, loadOlder, olderLoading };
};

export const useTaskCommentPeople = (taskId, enabled) =>
  useQuery({
    queryKey: keys.people(taskId),
    queryFn: () => taskCommentsApi.people(taskId),
    enabled: Boolean(taskId) && enabled,
    staleTime: 5 * 60 * 1000,
  });

const useRefresh = (taskId) => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.all(taskId), predicate: (q) => q.queryKey[2] !== "people" });
};

export const useCreateTaskComment = (taskId) => {
  const refresh = useRefresh(taskId);
  return useMutation({
    mutationFn: (payload) => taskCommentsApi.create(taskId, payload),
    onSuccess: refresh,
  });
};

export const useUpdateTaskComment = (taskId) => {
  const refresh = useRefresh(taskId);
  return useMutation({
    mutationFn: ({ commentId, message }) => taskCommentsApi.update(commentId, message),
    onSuccess: refresh,
  });
};

export const useDeleteTaskComment = (taskId) => {
  const refresh = useRefresh(taskId);
  return useMutation({
    mutationFn: (commentId) => taskCommentsApi.remove(commentId),
    onSuccess: refresh,
  });
};

export const useFollowTaskComments = (taskId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (following) => taskCommentsApi.follow(taskId, following),
    onSuccess: ({ following }) =>
      queryClient.setQueryData(keys.list(taskId), (current) => (current ? { ...current, following } : current)),
  });
};

/** Marks the thread read and clears the unread counts on the page. */
export const useMarkTaskCommentsRead = (taskId) => {
  const queryClient = useQueryClient();
  return () =>
    taskCommentsApi
      .read(taskId)
      .then(() =>
        queryClient.setQueryData(keys.summary(taskId), (current) => {
          if (!current) return current;
          const bySubTask = Object.fromEntries(
            Object.entries(current.bySubTask || {}).map(([key, value]) => [key, { ...value, unread: 0 }])
          );
          return { ...current, unread: 0, bySubTask };
        })
      )
      .catch(() => {});
};

const TYPING_SHOWN_MS = 5000;

/**
 * While the task page is open: joins the task's room so new, edited and
 * deleted comments show up at once, and tracks who is typing a comment.
 * Returns the ids of people typing now (not this person).
 */
export const useTaskCommentsLive = (taskId, myId) => {
  const queryClient = useQueryClient();
  const [typing, setTyping] = useState({});
  const timers = useRef({});

  useEffect(() => {
    if (!taskId) return undefined;
    const id = String(taskId);
    const room = `task_${id}`;
    socketService.joinRoom(room);

    const onChange = (data) => {
      if (String(data?.taskId) !== id) return;
      queryClient.invalidateQueries({ queryKey: keys.all(id), predicate: (q) => q.queryKey[2] !== "people" });
      // A sent comment ends that person's "typing"
      if (data.action === "created" && data.by) {
        setTyping((current) => {
          const next = { ...current };
          delete next[data.by];
          return next;
        });
      }
    };

    const onTyping = (data) => {
      if (String(data?.taskId) !== id || !data.userId || String(data.userId) === String(myId)) return;
      clearTimeout(timers.current[data.userId]);
      if (data.typing) {
        setTyping((current) => ({ ...current, [data.userId]: true }));
        timers.current[data.userId] = setTimeout(() => {
          setTyping((current) => {
            const next = { ...current };
            delete next[data.userId];
            return next;
          });
        }, TYPING_SHOWN_MS);
      } else {
        setTyping((current) => {
          const next = { ...current };
          delete next[data.userId];
          return next;
        });
      }
    };

    socketService.onTaskComments(onChange);
    socketService.onTaskCommentTyping(onTyping);
    const pending = timers.current;
    return () => {
      socketService.offTaskComments(onChange);
      socketService.offTaskCommentTyping(onTyping);
      socketService.leaveRoom(room);
      Object.values(pending).forEach(clearTimeout);
      setTyping({});
    };
  }, [taskId, myId, queryClient]);

  return Object.keys(typing);
};
