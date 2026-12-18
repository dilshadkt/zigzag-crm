import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import { FiBell, FiBellOff, FiFile, FiLoader, FiMessageSquare, FiPaperclip, FiSend, FiX } from "react-icons/fi";
import socketService from "../../services/socketService";
import CommentEditor from "./CommentEditor";
import CommentItem from "./CommentItem";
import {
  useCreateTaskComment,
  useDeleteTaskComment,
  useFollowTaskComments,
  useMarkTaskCommentsRead,
  useTaskCommentPeople,
  useTaskComments,
  useUpdateTaskComment,
} from "./api";
import { ACCEPT, MAX_FILE_BYTES, MAX_FILES, dayLabel, formatBytes, idOf, kindOfFile, personName } from "./utils";
import "./comments.css";

const GROUP_GAP_MS = 5 * 60 * 1000;
const TYPING_EVERY_MS = 2500;

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

/** Draft attachments under the box, with a remove button each. */
const DraftFiles = ({ files, onRemove }) => (
  <div className="mb-2 flex flex-wrap gap-2">
    {files.map((f) => (
      <div key={f.id} className="relative flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 pr-7">
        {f.preview ? (
          <img src={f.preview} alt="" className="h-10 w-10 rounded-lg object-cover" />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-slate-400">
            <FiFile className="h-4 w-4" />
          </span>
        )}
        <span className="max-w-[120px]">
          <span className="block truncate text-[11px] font-semibold text-slate-700">{f.name}</span>
          <span className="block text-[10px] text-slate-400">{formatBytes(f.file.size)}</span>
        </span>
        <button
          type="button"
          onClick={() => onRemove(f.id)}
          className="absolute right-1 top-1 rounded-md p-0.5 text-slate-400 hover:bg-white hover:text-rose-600"
          aria-label={`Remove ${f.name}`}
        >
          <FiX className="h-3.5 w-3.5" />
        </button>
      </div>
    ))}
  </div>
);

/**
 * The comments panel, sliding in from the right of the task page. It does not
 * cover the middle of the page, so the subtasks stay in view while writing.
 *
 * scope: "all", "task" (the task itself) or a subtask id.
 */
const CommentsPanel = ({ taskId, taskTitle, scope, onScopeChange, onClose, focusCommentId, myId, typingIds, summary }) => {
  const { data, isLoading, isError, refetch, loadOlder, olderLoading } = useTaskComments(taskId, true);
  const { data: peopleData } = useTaskCommentPeople(taskId, true);
  const create = useCreateTaskComment(taskId);
  const update = useUpdateTaskComment(taskId);
  const remove = useDeleteTaskComment(taskId);
  const follow = useFollowTaskComments(taskId);
  const markRead = useMarkTaskCommentsRead(taskId);

  const people = useMemo(() => (peopleData?.people || []).filter((p) => idOf(p) !== String(myId)), [peopleData, myId]);
  const comments = useMemo(() => data?.comments || [], [data]);
  const subTasks = useMemo(() => data?.subTasks || [], [data]);
  const subTaskTitle = useCallback((id) => subTasks.find((s) => idOf(s) === idOf(id))?.title, [subTasks]);

  // The read mark when the panel opened: comments after it get the "New" line
  const [openedReadAt, setOpenedReadAt] = useState(undefined);
  useEffect(() => {
    if (data && openedReadAt === undefined) setOpenedReadAt(data.lastReadAt ? new Date(data.lastReadAt) : null);
  }, [data, openedReadAt]);

  // Everything shown is read; again when more arrives while open
  const newest = comments[comments.length - 1]?._id;
  useEffect(() => {
    if (data) markRead();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest, Boolean(data)]);

  const visible = useMemo(() => {
    if (scope === "all") return comments;
    if (scope === "task") return comments.filter((c) => !c.subTask);
    return comments.filter((c) => idOf(c.subTask) === String(scope));
  }, [comments, scope]);

  const firstNewId = useMemo(() => {
    if (openedReadAt === undefined) return null;
    const first = visible.find(
      (c) => idOf(c.author) !== String(myId) && !c.deleted && (!openedReadAt || new Date(c.createdAt) > openedReadAt)
    );
    return first?._id || null;
  }, [visible, openedReadAt, myId]);

  /* ------------------------------- scrolling ------------------------------- */
  const list = useRef(null);
  const nearBottom = useRef(true);
  const [flashId, setFlashId] = useState(null);
  const lastCount = useRef(0);

  const onScroll = () => {
    const el = list.current;
    if (el) nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  // Opening, changing the filter, or a new comment while at the bottom: go to
  // the end. Older comments added on top: stay where the reader is.
  const lastFirst = useRef("");
  const lastHeight = useRef(0);
  const lastScope = useRef(scope);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !data) return;
    if (lastScope.current !== scope) {
      lastScope.current = scope;
      lastCount.current = 0;
      lastFirst.current = "";
      nearBottom.current = true;
    }
    const firstId = visible[0]?._id || "";
    const olderAdded = Boolean(lastFirst.current) && firstId !== lastFirst.current && visible.length > lastCount.current;
    if (olderAdded) el.scrollTop += el.scrollHeight - lastHeight.current;
    else if (nearBottom.current || lastCount.current === 0) el.scrollTop = el.scrollHeight;
    lastCount.current = visible.length;
    lastFirst.current = firstId;
    lastHeight.current = el.scrollHeight;
  }, [visible, data, scope]);

  // From a notification: that comment, highlighted (once)
  const focused = useRef(null);
  useEffect(() => {
    if (!focusCommentId || !data || focused.current === focusCommentId) return;
    const el = document.getElementById(`task-comment-${focusCommentId}`);
    if (el) {
      focused.current = focusCommentId;
      el.scrollIntoView({ block: "center" });
      setFlashId(focusCommentId);
      nearBottom.current = false;
    }
  }, [focusCommentId, data, visible]);

  /* -------------------------------- writing -------------------------------- */
  const editor = useRef(null);
  const fileInput = useRef(null);
  const [drafts, setDrafts] = useState([]);
  const [empty, setEmpty] = useState(true);
  const [progress, setProgress] = useState(null);
  const target = scope === "all" ? "task" : scope;
  const [writeTo, setWriteTo] = useState(target);
  useEffect(() => setWriteTo(target), [target]);
  // A subtask removed while the panel was open
  useEffect(() => {
    if (writeTo !== "task" && data && !subTasks.some((s) => idOf(s) === String(writeTo))) setWriteTo("task");
  }, [writeTo, subTasks, data]);

  const addFiles = useCallback((files, preferredKind) => {
    setDrafts((current) => {
      const next = [...current];
      for (const file of files) {
        if (next.length >= MAX_FILES) {
          toast.error(`Attach at most ${MAX_FILES} files to one comment`);
          break;
        }
        const kind = kindOfFile(file, preferredKind);
        if (!kind) {
          toast.error(`"${file.name}" is not a supported file`);
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          toast.error(`"${file.name}" is larger than 50 MB`);
          continue;
        }
        const name = file.name && file.name !== "image.png" ? file.name : `screenshot-${next.length + 1}.png`;
        next.push({
          id: `${Date.now()}-${Math.random()}`,
          file,
          kind,
          name,
          preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
        });
      }
      return next;
    });
  }, []);

  const removeDraft = (id) =>
    setDrafts((current) => {
      const gone = current.find((d) => d.id === id);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      return current.filter((d) => d.id !== id);
    });

  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  useEffect(() => () => draftsRef.current.forEach((d) => d.preview && URL.revokeObjectURL(d.preview)), []);

  const lastTyping = useRef(0);
  const onTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTyping.current > TYPING_EVERY_MS) {
      lastTyping.current = now;
      socketService.sendTaskCommentTyping(taskId, true);
    }
  }, [taskId]);

  const send = async () => {
    if (create.isPending) return;
    const html = editor.current?.getHtml() || "";
    if (!html && !drafts.length) {
      editor.current?.focus();
      return;
    }
    setProgress(drafts.length ? 0 : null);
    try {
      await create.mutateAsync({
        message: html,
        subTask: writeTo === "task" ? null : writeTo,
        attachments: drafts,
        onProgress: drafts.length ? setProgress : undefined,
      });
      editor.current?.clear();
      drafts.forEach((d) => d.preview && URL.revokeObjectURL(d.preview));
      setDrafts([]);
      nearBottom.current = true;
      lastTyping.current = 0;
      socketService.sendTaskCommentTyping(taskId, false);
      editor.current?.focus();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setProgress(null);
    }
  };

  const save = (commentId, message) => update.mutateAsync({ commentId, message });
  const del = (commentId) => remove.mutateAsync(commentId);

  /* ---------------------------------- misc --------------------------------- */
  // Wide screens make room for the panel instead of covering the subtasks
  useEffect(() => {
    document.body.classList.add("task-comments-open");
    return () => document.body.classList.remove("task-comments-open");
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const [dragging, setDragging] = useState(false);
  const onDrop = (e) => {
    setDragging(false);
    const files = [...(e.dataTransfer?.files || [])];
    if (!files.length) return;
    e.preventDefault();
    addFiles(files);
  };

  const typingNames = typingIds
    .map((id) => people.find((p) => idOf(p) === String(id)))
    .filter(Boolean)
    .map((p) => p.firstName || personName(p));

  const counts = summary?.bySubTask || {};
  const chip = (key, label, count, unread) => (
    <button
      key={key}
      type="button"
      onClick={() => onScopeChange(key)}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
        scope === key ? "border-[#3F8CFF] bg-[#3F8CFF] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-600"
      }`}
      title={label}
    >
      <span className="max-w-[150px] truncate">{label}</span>
      {count > 0 && <span className={scope === key ? "text-white/80" : "text-slate-400"}>{count}</span>}
      {unread > 0 && scope !== key && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-label={`${unread} unread`} />}
    </button>
  );

  // In <body>, so no parent's transform or overflow can move or clip it
  return createPortal(
    <aside
      role="dialog"
      aria-label="Task comments"
      className="task-comments-panel fixed right-0 top-0 z-[90] flex h-full w-full flex-col border-l border-slate-200 bg-white shadow-2xl sm:w-[420px]"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDragging(false)}
      onDrop={onDrop}
    >
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-slate-100 px-4 pb-3 pt-4">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3F8CFF]">
          <FiMessageSquare className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold text-slate-900">Comments</h2>
          <p className="truncate text-xs text-slate-500" title={taskTitle}>
            {taskTitle} · <span className="text-slate-400">Team only, not shown to the client</span>
          </p>
        </div>
        {data && (
          <button
            type="button"
            onClick={() => follow.mutate(!data.following, { onError: (e) => toast.error(e.message) })}
            disabled={follow.isPending}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              data.following ? "border-blue-100 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500 hover:text-blue-600"
            }`}
            title={data.following ? "You get a notification for new comments. Click to mute." : "Get a notification for new comments"}
          >
            {data.following ? <FiBell className="h-3.5 w-3.5" /> : <FiBellOff className="h-3.5 w-3.5" />}
            {data.following ? "Following" : "Follow"}
          </button>
        )}
        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close comments">
          <FiX className="h-5 w-5" />
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2.5 custom-scrollbar">
        {chip("all", "All", summary?.total || 0, summary?.unread || 0)}
        {chip("task", "Task", counts.task?.total || 0, counts.task?.unread || 0)}
        {subTasks.map((s) => chip(String(s._id), s.title, counts[s._id]?.total || 0, counts[s._id]?.unread || 0))}
      </div>

      {/* Thread */}
      <div ref={list} onScroll={onScroll} className="relative flex-1 overflow-y-auto py-2 custom-scrollbar">
        {isLoading && (
          <div className="flex h-full items-center justify-center text-slate-400">
            <FiLoader className="h-5 w-5 animate-spin" />
          </div>
        )}
        {isError && (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="text-sm text-slate-500">The comments could not be loaded.</p>
            <button type="button" onClick={() => refetch()} className="text-sm font-semibold text-blue-600 hover:underline">
              Try again
            </button>
          </div>
        )}
        {data?.hasMore && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={loadOlder}
              disabled={olderLoading}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-500 hover:text-blue-600"
            >
              {olderLoading && <FiLoader className="h-3 w-3 animate-spin" />} Show older comments
            </button>
          </div>
        )}
        {data && visible.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-300">
              <FiMessageSquare className="h-6 w-6" />
            </span>
            <p className="text-sm font-semibold text-slate-700">No comments yet</p>
            <p className="mt-1 text-xs text-slate-500">
              {scope === "all" || scope === "task"
                ? "Ask a question, share feedback, or type @ to bring in a teammate."
                : `Comments here are about "${subTaskTitle(scope) || "this subtask"}" and reach the people working on it.`}
            </p>
          </div>
        )}
        {visible.map((comment, index) => {
          const previous = visible[index - 1];
          const newDay = !previous || !sameDay(previous.createdAt, comment.createdAt);
          const compact =
            !newDay &&
            previous &&
            !previous.deleted &&
            !comment.deleted &&
            comment._id !== firstNewId &&
            idOf(previous.author) === idOf(comment.author) &&
            idOf(previous.subTask) === idOf(comment.subTask) &&
            new Date(comment.createdAt) - new Date(previous.createdAt) < GROUP_GAP_MS;
          return (
            <React.Fragment key={comment._id}>
              {newDay && (
                <div className="flex items-center gap-3 px-4 py-2">
                  <span className="h-px flex-1 bg-slate-100" />
                  <span className="text-[11px] font-semibold text-slate-400">{dayLabel(comment.createdAt)}</span>
                  <span className="h-px flex-1 bg-slate-100" />
                </div>
              )}
              {comment._id === firstNewId && (
                <div className="flex items-center gap-3 px-4 py-1">
                  <span className="h-px flex-1 bg-rose-200" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500">New</span>
                  <span className="h-px flex-1 bg-rose-200" />
                </div>
              )}
              <CommentItem
                comment={comment}
                myId={String(myId)}
                people={people}
                compact={compact}
                showScope={scope === "all" && !compact && subTasks.length > 0}
                subTaskTitle={comment.subTask ? subTaskTitle(comment.subTask) : null}
                onOpenScope={onScopeChange}
                onSave={save}
                onDelete={del}
                flash={flashId === comment._id}
              />
            </React.Fragment>
          );
        })}
        {dragging && (
          <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/80 text-sm font-semibold text-blue-600">
            Drop files to attach
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-slate-100 px-4 pb-4 pt-2">
        <p className="h-4 text-[11px] italic text-slate-400" aria-live="polite">
          {typingNames.length === 1 && `${typingNames[0]} is typing…`}
          {typingNames.length === 2 && `${typingNames[0]} and ${typingNames[1]} are typing…`}
          {typingNames.length > 2 && "Several people are typing…"}
        </p>
        {subTasks.length > 0 && (
          <label className="mb-1.5 flex items-center gap-2 text-[11px] text-slate-500">
            <span className="shrink-0 font-semibold">Comment on</span>
            <select
              value={writeTo}
              onChange={(e) => setWriteTo(e.target.value)}
              className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none focus:border-blue-300"
            >
              <option value="task">The whole task</option>
              {subTasks.map((s) => (
                <option key={s._id} value={String(s._id)}>
                  Subtask: {s.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {drafts.length > 0 && <DraftFiles files={drafts} onRemove={removeDraft} />}
        <CommentEditor
          ref={editor}
          people={people}
          placeholder="Write a comment… type @ to mention"
          onSubmit={send}
          onFiles={addFiles}
          onTyping={onTyping}
          onEmptyChange={setEmpty}
          autoFocus={!focusCommentId}
          actions={
            <>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  addFiles([...(e.target.files || [])]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                title="Attach files (or paste a screenshot)"
                aria-label="Attach files"
              >
                <FiPaperclip className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={send}
                disabled={create.isPending || (empty && !drafts.length)}
                className="flex items-center gap-1.5 rounded-lg bg-[#3F8CFF] px-3 py-1.5 text-xs font-semibold text-white transition-opacity disabled:opacity-50"
              >
                {create.isPending ? (
                  <>
                    <FiLoader className="h-3.5 w-3.5 animate-spin" />
                    {progress != null ? `${Math.round(progress * 100)}%` : "Sending"}
                  </>
                ) : (
                  <>
                    <FiSend className="h-3.5 w-3.5" /> Send
                  </>
                )}
              </button>
            </>
          }
        />
        <p className="mt-1.5 hidden text-[10px] text-slate-400 sm:block">Enter to send · Shift+Enter for a new line · paste a screenshot to attach it</p>
      </div>
    </aside>,
    document.body
  );
};

export default CommentsPanel;
