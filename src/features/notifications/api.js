import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/client";

// Under the "notifications" key, so the existing read/unread cache updates in
// api/hooks.js reach these lists too.
const FEED_KEY = ["notifications", "feed"];

/** One tab of the bell panel: { category, unread, limit }. */
export const useNotificationFeed = ({ category = "all", unread = false, limit = 30 } = {}, enabled = true) =>
  useQuery({
    queryKey: [...FEED_KEY, category, unread, limit],
    queryFn: async () =>
      (
        await apiClient.get("/notifications", {
          params: { limit, ...(category !== "all" ? { category } : {}), ...(unread ? { unread: "true" } : {}) },
        })
      ).data,
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
    // Sockets can drop silently; keep it self-healing
    refetchInterval: 2 * 60 * 1000,
  });

const markReadInCaches = (queryClient, isMatch) => {
  let changed = 0;
  queryClient.setQueriesData({ queryKey: ["notifications"] }, (old) => {
    if (!old?.notifications) return old;
    let n = 0;
    const notifications = old.notifications.map((item) => {
      if (item.read || !isMatch(item)) return item;
      n += 1;
      return { ...item, read: true };
    });
    changed = Math.max(changed, n);
    return n ? { ...old, notifications, unreadCount: Math.max(0, (old.unreadCount || 0) - n) } : old;
  });
  return changed;
};

const refreshCounts = (queryClient) => {
  queryClient.invalidateQueries({ queryKey: ["notifications"] });
  queryClient.invalidateQueries({ queryKey: ["unreadNotificationCount"] });
};

/** Marks a list of ids read (one notification, or a folded group). */
export const useMarkRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids) => {
      const list = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
      if (!list.length) return null;
      if (list.length === 1) return (await apiClient.patch(`/notifications/${list[0]}/read`)).data;
      return (await apiClient.patch("/notifications/mark-read", { ids: list })).data;
    },
    onMutate: (ids) => {
      const set = new Set((Array.isArray(ids) ? ids : [ids]).map(String));
      markReadInCaches(queryClient, (item) => set.has(String(item._id)));
    },
    onSettled: () => refreshCounts(queryClient),
  });
};

/** "Mark all read" for the tab that is open ("all" = everything). */
export const useMarkCategoryRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (category) =>
      (await apiClient.patch("/notifications/mark-all-read", {}, { params: category && category !== "all" ? { category } : {} })).data,
    onSettled: () => refreshCounts(queryClient),
  });
};
