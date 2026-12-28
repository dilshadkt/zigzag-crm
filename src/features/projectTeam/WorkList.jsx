const SHOWN = 4;

const dueLabel = (value) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "";

/** The tasks a person holds, with due dates. `linkFor(taskId)` makes the names links. */
const WorkList = ({ work = [], total = work.length, shown = SHOWN, linkFor }) => (
  <ul className="mt-1 flex flex-col gap-0.5 text-[12px] text-gray-600">
    {work.slice(0, shown).map((item, index) => {
      const note = item.type === "recurring" ? "recurring" : item.dueDate ? `due ${dueLabel(item.dueDate)}` : "";
      return (
        <li key={`${item.taskId}-${index}`} className="flex min-w-0 items-baseline justify-between gap-3">
          {linkFor && item.taskId ? (
            <a href={linkFor(item.taskId)} target="_blank" rel="noreferrer" className="truncate text-[#3F8CFF] hover:underline" title={item.title}>
              {item.title}
            </a>
          ) : (
            <span className="truncate" title={item.title}>
              {item.title}
            </span>
          )}
          {note && <span className="shrink-0 text-gray-400">{note}</span>}
        </li>
      );
    })}
    {total > Math.min(shown, work.length) && (
      <li className="text-gray-400">+{total - Math.min(shown, work.length)} more</li>
    )}
  </ul>
);

export default WorkList;
