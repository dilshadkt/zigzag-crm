import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FiBellOff, FiCheckCircle } from "react-icons/fi";
import socketService from "../../../services/socketService";
import { CATEGORIES } from "../config";
import { useMarkCategoryRead, useNotificationFeed } from "../api";
import { useOpenNotification } from "../useOpenNotification";
import NotificationFeed from "./NotificationFeed";
import ActionNeeded from "./ActionNeeded";
import { useActionItems } from "./useActionItems";

const STORAGE_KEY = "notifications-view";
const readView = () => {
  try {
    return { category: "all", unread: false, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return { category: "all", unread: false };
  }
};

/**
 * The notification inbox: "Needs your action" pinned on top, category tabs
 * with unread counts, an unread-only switch, and the feed grouped by day.
 * Used by the bell panel (compact) and the Notifications page.
 */
const Inbox = ({ compact = false, onNavigate, pageSize = 30, renderHeaderExtra }) => {
  const queryClient = useQueryClient();
  const [view, setView] = useState(readView);
  const [limit, setLimit] = useState(pageSize);
  const { category, unread } = view;
  const { data, isLoading, isFetching } = useNotificationFeed({ category, unread, limit });
  const markCategory = useMarkCategoryRead();
  const open = useOpenNotification(onNavigate);
  const actions = useActionItems(category);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(view));
    } catch {
      /* ignore */
    }
    setLimit(pageSize);
  }, [view, pageSize]);

  // New notifications appear straight away
  useEffect(() => {
    const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
    socketService.onNewNotification(refresh);
    socketService.onSubtaskAssigned(refresh);
    return () => {
      socketService.offNewNotification(refresh);
      socketService.offSubtaskAssigned(refresh);
    };
  }, [queryClient]);

  const counts = data?.categoryCounts || {};
  const notifications = data?.notifications || [];
  const tabUnread = counts[category]?.unread || 0;
  // Tabs with nothing in them stay hidden (All always shows)
  const tabs = CATEGORIES.filter((c) => c.key === "all" || c.key === category || (counts[c.key]?.total || 0) > 0);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="shrink-0 border-b border-[#E4E6E8]">
        <div className="flex gap-0.5 overflow-x-auto hide-scrollbar px-2 pt-2" role="tablist" aria-label="Notification categories">
          {tabs.map((tab) => {
            const active = tab.key === category;
            const n = counts[tab.key]?.unread || 0;
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={active}
                onClick={() => setView((v) => ({ ...v, category: tab.key }))}
                className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-2 text-[13px] font-semibold border-b-2 -mb-px transition-colors ${
                  active ? "border-[#3F8CFF] text-[#3F8CFF]" : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
                data-testid={`notification-tab-${tab.key}`}
              >
                {tab.label}
                {n > 0 && (
                  <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${active ? "bg-[#3F8CFF] text-white" : "bg-gray-200 text-gray-700"}`}>
                    {n > 99 ? "99+" : n}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 px-4 py-2">
          <label className="inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none">
            <span className={`relative inline-block w-8 h-[18px] rounded-full transition-colors ${unread ? "bg-[#3F8CFF]" : "bg-gray-300"}`}>
              <input
                type="checkbox"
                className="sr-only"
                checked={unread}
                onChange={(e) => setView((v) => ({ ...v, unread: e.target.checked }))}
                data-testid="notification-unread-only"
              />
              <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${unread ? "left-[16px]" : "left-[2px]"}`} />
            </span>
            Unread only
          </label>
          <div className="flex items-center gap-3">
            {renderHeaderExtra?.()}
            {tabUnread > 0 && (
              <button
                type="button"
                onClick={() => markCategory.mutate(category)}
                disabled={markCategory.isPending}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-50"
                data-testid="notification-mark-all"
              >
                {category === "all" ? "Mark all read" : `Mark ${CATEGORIES.find((c) => c.key === category)?.label} read`}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <ActionNeeded items={actions} onNavigate={onNavigate} />
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : notifications.length ? (
          <>
            <NotificationFeed notifications={notifications} onOpen={open} compact={compact} />
            {data?.hasMore && (
              <div className="p-3 text-center">
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + pageSize)}
                  disabled={isFetching}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-50"
                >
                  {isFetching ? "Loading…" : "Show older"}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-8 py-14 text-gray-500">
            {unread ? <FiCheckCircle className="w-10 h-10 mb-3 text-green-500" /> : <FiBellOff className="w-10 h-10 mb-3 opacity-40" />}
            <p className="text-sm font-semibold text-gray-700">{unread ? "You're all caught up" : "No notifications here"}</p>
            <p className="text-xs mt-1">
              {unread ? "Nothing unread in this tab." : "Notifications are kept for 2 days."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Inbox;
