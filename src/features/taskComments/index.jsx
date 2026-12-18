import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiMessageSquare } from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import CommentsPanel from "./CommentsPanel";
import { useTaskCommentSummary, useTaskCommentsLive } from "./api";

/**
 * Comments on a task page. Returns the summary counts, a way to open the
 * panel (on "all", "task" or a subtask id) and the panel to render.
 * The link from a notification (?comments=1&sub=…&c=…) opens it too.
 */
export const useTaskCommentsPanel = (task) => {
  const taskId = task?._id ? String(task._id) : null;
  const { user } = useAuth();
  const myId = user?._id || user?.id;
  const [state, setState] = useState({ open: false, scope: "all", focus: null });
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: summary } = useTaskCommentSummary(taskId);
  const typingIds = useTaskCommentsLive(taskId, myId);

  useEffect(() => {
    if (!taskId || searchParams.get("comments") !== "1") return;
    setState({ open: true, scope: searchParams.get("sub") || "all", focus: searchParams.get("c") });
    const next = new URLSearchParams(searchParams);
    ["comments", "sub", "c"].forEach((key) => next.delete(key));
    setSearchParams(next, { replace: true });
  }, [taskId, searchParams, setSearchParams]);

  // Moving to another task closes it (a link to the new task opens it again)
  const shownTask = useRef(taskId);
  useEffect(() => {
    if (shownTask.current === taskId) return;
    shownTask.current = taskId;
    if (searchParams.get("comments") !== "1") setState({ open: false, scope: "all", focus: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const openPanel = useCallback((scope = "all") => setState({ open: true, scope: String(scope), focus: null }), []);
  const close = useCallback(() => setState((s) => ({ ...s, open: false, focus: null })), []);
  const setScope = useCallback((scope) => setState((s) => ({ ...s, scope: String(scope), focus: null })), []);

  const panel =
    state.open && taskId ? (
      <CommentsPanel
        taskId={taskId}
        taskTitle={task?.title || ""}
        scope={state.scope}
        onScopeChange={setScope}
        onClose={close}
        focusCommentId={state.focus}
        myId={myId}
        typingIds={typingIds}
        summary={summary}
      />
    ) : null;

  return { summary, openPanel, isOpen: state.open, panel };
};

/** "Comments" in the Task Details header, with the unread count. */
export const CommentsButton = ({ summary, onClick, active }) => {
  const total = summary?.total || 0;
  const unread = summary?.unread || 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex items-center gap-2 rounded-xl border px-4 py-2 text-[13px] font-bold shadow-sm transition-colors ${
        active ? "border-blue-200 bg-blue-50 text-blue-700" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
      }`}
      title={unread ? `${unread} new comment${unread === 1 ? "" : "s"}` : "Comments on this task and its subtasks"}
    >
      <FiMessageSquare className="h-4 w-4 text-gray-500" />
      Comments
      {total > 0 && <span className="text-gray-400">{total}</span>}
      {unread > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </button>
  );
};

/** The speech bubble on a subtask row: its comment count, red when unread. */
export const SubtaskCommentButton = ({ counts, onClick }) => {
  const total = counts?.total || 0;
  const unread = counts?.unread || 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex items-center gap-1 rounded-lg p-1.5 text-xs font-semibold transition-colors ${
        unread ? "text-rose-600 hover:bg-rose-50" : "text-blue-500 hover:bg-blue-50"
      }`}
      title={unread ? `${unread} new comment${unread === 1 ? "" : "s"} on this subtask` : "Comments on this subtask"}
      aria-label="Comments on this subtask"
    >
      <FiMessageSquare className="h-4 w-4" />
      {total > 0 && <span>{total}</span>}
      {unread > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
    </button>
  );
};
