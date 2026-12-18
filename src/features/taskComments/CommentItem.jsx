import React, { useMemo, useRef, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";
import { FiEdit2, FiLoader, FiTrash2 } from "react-icons/fi";
import CommentEditor, { Avatar, cleanCommentHtml } from "./CommentEditor";
import CommentFiles from "./CommentFiles";
import { idOf, personName } from "./utils";

/** Saved comment text; mentions of the reader stand out. */
const CommentBody = ({ html, myId }) => {
  const safe = useMemo(() => {
    const clean = cleanCommentHtml(html);
    return myId ? clean.split(`data-mention="${myId}"`).join(`data-mention="${myId}" data-me="1"`) : clean;
  }, [html, myId]);
  if (!safe) return null;
  return <div className="task-comment-body select-text text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: safe }} />;
};

const CommentItem = ({ comment, myId, people, subTaskTitle, showScope, onOpenScope, onSave, onDelete, flash, compact }) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const editor = useRef(null);
  const author = comment.author;
  const created = new Date(comment.createdAt);

  const save = async () => {
    const html = editor.current?.getHtml() || "";
    if (!html && !comment.files?.length) {
      toast.error("Write something, or delete the comment instead");
      return;
    }
    setSaving(true);
    try {
      await onSave(comment._id, html);
      setEditing(false);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this comment? Its files are deleted too.")) return;
    setDeleting(true);
    try {
      await onDelete(comment._id);
    } catch (error) {
      toast.error(error.message);
      setDeleting(false);
    }
  };

  if (comment.deleted) {
    return (
      <div id={`task-comment-${comment._id}`} className="flex gap-2.5 px-4 py-2">
        <span className="h-8 w-8 shrink-0" />
        <p className="text-xs italic text-slate-400">This comment was deleted.</p>
      </div>
    );
  }

  return (
    <div
      id={`task-comment-${comment._id}`}
      className={`group flex gap-2.5 px-4 ${compact ? "pt-0.5 pb-1.5" : "pt-2.5 pb-1.5"} hover:bg-slate-50/70 ${flash ? "task-comment-flash" : ""}`}
    >
      {compact ? (
        <span className="w-8 shrink-0 pt-0.5 text-right text-[10px] text-slate-300 opacity-0 group-hover:opacity-100" title={format(created, "PPpp")}>
          {format(created, "HH:mm")}
        </span>
      ) : (
        <Avatar person={author} size="h-8 w-8" text="text-xs" />
      )}
      <div className="min-w-0 flex-1">
        {!compact && (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[13px] font-semibold text-slate-800">{personName(author)}</span>
            <span className="text-[11px] text-slate-400" title={format(created, "PPpp")}>
              {formatDistanceToNow(created, { addSuffix: true })}
            </span>
            {comment.editedAt && <span className="text-[10px] text-slate-400" title={format(new Date(comment.editedAt), "PPpp")}>(edited)</span>}
          </div>
        )}
        {showScope && (
          <button
            type="button"
            onClick={() => onOpenScope(comment.subTask ? idOf(comment.subTask) : "task")}
            className="mt-0.5 mb-1 inline-flex max-w-full items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 hover:bg-indigo-100"
            title="Show only this part's comments"
          >
            <span className="truncate">{comment.subTask ? `Subtask: ${subTaskTitle || "removed subtask"}` : "Task"}</span>
          </button>
        )}

        {editing ? (
          <div className="mt-1">
            <CommentEditor
              ref={editor}
              initialHtml={comment.body}
              people={people}
              placeholder="Edit your comment"
              onSubmit={save}
              autoFocus
              actions={
                <>
                  <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving}
                    className="flex items-center gap-1 rounded-lg bg-[#3F8CFF] px-3 py-1 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {saving && <FiLoader className="h-3 w-3 animate-spin" />} Save
                  </button>
                </>
              }
            />
          </div>
        ) : (
          <>
            <CommentBody html={comment.body} myId={myId} />
            {compact && comment.editedAt && <span className="text-[10px] text-slate-400">(edited)</span>}
          </>
        )}
        <CommentFiles commentId={comment._id} files={comment.files} />
      </div>
      {!editing && (comment.canEdit || comment.canDelete) && (
        <div className="flex shrink-0 items-start gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100">
          {comment.canEdit && (
            <button type="button" onClick={() => setEditing(true)} className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-blue-600" aria-label="Edit comment" title="Edit">
              <FiEdit2 className="h-3.5 w-3.5" />
            </button>
          )}
          {comment.canDelete && (
            <button type="button" onClick={remove} disabled={deleting} className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-rose-600" aria-label="Delete comment" title="Delete">
              {deleting ? <FiLoader className="h-3.5 w-3.5 animate-spin" /> : <FiTrash2 className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default CommentItem;
