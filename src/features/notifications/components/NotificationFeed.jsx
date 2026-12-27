import { useState } from "react";
import { FiCheck, FiChevronDown, FiChevronRight } from "react-icons/fi";
import { avatarOf, groupFeed, metaFor, timeAgo } from "../config";
import { useMarkRead } from "../api";

const TypeIcon = ({ notification, size = "md" }) => {
  const meta = metaFor(notification.type);
  const Icon = meta.icon;
  const photo = avatarOf(notification);
  const box = size === "sm" ? "w-8 h-8" : "w-10 h-10";
  return (
    <div className={`${box} shrink-0 rounded-full overflow-hidden flex items-center justify-center ${meta.tone}`}>
      {photo ? <img src={photo} alt="" className="w-full h-full object-cover" /> : <Icon className={size === "sm" ? "w-4 h-4" : "w-[18px] h-[18px]"} />}
    </div>
  );
};

const Tags = ({ n }) => {
  const tags = [];
  if (n.type === "task_assigned" && n.data?.projectName) tags.push(["bg-blue-100 text-blue-700", n.data.projectName]);
  if (n.type === "task_updated" && n.data?.reviewRequired) tags.push(["bg-purple-100 text-purple-700", "Needs review"]);
  if (n.type === "task_updated" && n.data?.approved) tags.push(["bg-green-100 text-green-700", "Approved"]);
  if (n.data?.isSubTask) tags.push(["bg-gray-100 text-gray-700", "Subtask"]);
  if (!tags.length && !(n.type === "message" && n.data?.messagePreview)) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      {tags.map(([cls, text]) => (
        <span key={text} className={`text-[10px] px-1.5 py-0.5 rounded-full ${cls}`}>
          {text}
        </span>
      ))}
      {n.type === "message" && n.data?.messagePreview && (
        <span className="text-[11px] text-gray-500 italic truncate max-w-full">&ldquo;{n.data.messagePreview}&rdquo;</span>
      )}
    </div>
  );
};

/** One notification row. */
export const NotificationRow = ({ notification: n, onOpen, compact = false, nested = false }) => (
  <button
    type="button"
    onClick={() => onOpen(n)}
    className={`w-full text-left flex gap-x-3 ${nested ? "pl-14 pr-4 py-2.5" : "px-4 py-3"} transition-colors hover:bg-gray-50 ${
      !n.read ? "bg-blue-50/60" : ""
    }`}
    data-testid="notification-row"
  >
    {!nested && (
      <div className="relative self-start shrink-0">
        <TypeIcon notification={n} />
        {!n.read && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-blue-600 rounded-full border-2 border-white" />}
      </div>
    )}
    <div className="flex-1 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <span className={`text-sm line-clamp-1 ${n.read ? "text-gray-700 font-medium" : "text-gray-900 font-semibold"}`}>
          {nested && !n.read && <span className="inline-block w-1.5 h-1.5 mr-1.5 mb-0.5 bg-blue-600 rounded-full" />}
          {nested ? n.message : n.title}
        </span>
        <span className="text-[11px] text-[#7D8592] whitespace-nowrap shrink-0">{timeAgo(n.createdAt)}</span>
      </div>
      {!nested && <p className={`text-[13px] text-[#7D8592] ${compact ? "line-clamp-2" : "line-clamp-3"}`}>{n.message}</p>}
      {!nested && <Tags n={n} />}
    </div>
  </button>
);

/** Several of the same automatic notification from one day, folded. */
const GroupRow = ({ group, onOpen, compact }) => {
  const [open, setOpen] = useState(false);
  const markRead = useMarkRead();
  const meta = metaFor(group.type);
  const unread = group.items.filter((n) => !n.read);
  const first = group.items[0];
  const preview = group.items
    .slice(0, 2)
    .map((n) => n.message)
    .join(" · ");

  return (
    <div className={unread.length ? "bg-blue-50/60" : ""} data-testid="notification-group">
      <div className="flex items-start gap-x-3 px-4 py-3 hover:bg-gray-50 transition-colors">
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex flex-1 min-w-0 gap-x-3 text-left" aria-expanded={open}>
          <div className="relative self-start shrink-0">
            <TypeIcon notification={first} />
            <span className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gray-800 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
              {group.items.length}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <span className={`text-sm ${unread.length ? "font-semibold text-gray-900" : "font-medium text-gray-700"}`}>
                {group.items.length} {meta.plural}
                {unread.length > 0 && unread.length < group.items.length && <span className="ml-1 text-[11px] font-medium text-blue-600">{unread.length} new</span>}
              </span>
              <span className="text-[11px] text-[#7D8592] whitespace-nowrap shrink-0">{timeAgo(first.createdAt)}</span>
            </div>
            {!open && <p className={`text-[13px] text-[#7D8592] ${compact ? "line-clamp-2" : "line-clamp-3"}`}>{preview}</p>}
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
              {open ? <FiChevronDown /> : <FiChevronRight />} {open ? "Hide" : "Show all"}
            </span>
          </div>
        </button>
        {unread.length > 0 && (
          <button
            type="button"
            title="Mark these as read"
            onClick={() => markRead.mutate(unread.map((n) => n._id))}
            className="shrink-0 mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-white"
          >
            <FiCheck />
          </button>
        )}
      </div>
      {open && (
        <div className="pb-1">
          {group.items.map((n) => (
            <NotificationRow key={n._id} notification={n} onOpen={onOpen} nested />
          ))}
        </div>
      )}
    </div>
  );
};

/** Notifications under Today / Yesterday / date headings, with repeats folded. */
const NotificationFeed = ({ notifications, onOpen, compact = false }) => {
  const sections = groupFeed(notifications);
  return (
    <div>
      {sections.map((section) => (
        <div key={section.label}>
          <div className="sticky top-0 z-[1] bg-white/95 backdrop-blur px-4 pt-3 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#7D8592]">
            {section.label}
          </div>
          <div className="divide-y divide-[#E4E6E8]/70">
            {section.rows.map((row) =>
              row.kind === "group" ? (
                <GroupRow key={row.key} group={row} onOpen={onOpen} compact={compact} />
              ) : (
                <NotificationRow key={row.key} notification={row.item} onOpen={onOpen} compact={compact} />
              )
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default NotificationFeed;
