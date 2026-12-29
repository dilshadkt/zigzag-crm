/**
 * A board column's title and count. When it holds both, main tasks and subtasks
 * are told apart: a main task's work is its subtasks' work, so the total is a
 * number of cards, not of pieces of work.
 */
const ColumnTitle = ({ title, tasks = 0, subtasks = 0 }) => (
  <span data-testid="column-title">
    {title} ({tasks + subtasks})
    {tasks > 0 && subtasks > 0 && (
      <span className="block text-[10px] font-normal opacity-80">
        {tasks} main task{tasks === 1 ? "" : "s"} + {subtasks} subtask{subtasks === 1 ? "" : "s"}
      </span>
    )}
  </span>
);

export default ColumnTitle;
