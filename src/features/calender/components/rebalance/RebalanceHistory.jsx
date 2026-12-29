import { useState } from "react";
import { format } from "date-fns";
import { FiRotateCcw } from "react-icons/fi";
import { plural } from "./helpers";
import { projectNames } from "./PlanScope";

const STATUS = {
  applied: { label: "Applied", style: "bg-emerald-100 text-emerald-700" },
  partially_undone: { label: "Partly undone", style: "bg-amber-100 text-amber-800" },
  undone: { label: "Undone", style: "bg-gray-100 text-gray-600" },
  undoing: { label: "Undoing…", style: "bg-gray-100 text-gray-600" },
};

const personName = (user) => `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "An admin";

const canUndo = (item) => item.status === "applied" || item.status === "partially_undone";

/**
 * Recent rebalances of one employee, newest first. Undo asks once more before
 * it runs and then lists anything it had to leave, with the reason.
 */
const RebalanceHistory = ({ items = [], onUndo, undoingId }) => {
  const [confirmId, setConfirmId] = useState(null);
  if (!items.length) return null;

  return (
    <ul className="space-y-2" data-testid="rebalance-history">
      {items.map((item) => {
        const moved = (item.changes || []).filter((c) => !c.undone).length;
        const deadlines = (item.deadlineChanges || []).length;
        const status = STATUS[item.status] || STATUS.applied;
        const busy = undoingId === item._id;
        return (
          <li
            key={item._id}
            data-testid="rebalance-history-item"
            data-status={item.status}
            className="rounded-xl border border-gray-100 bg-white px-3 py-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.style}`}>{status.label}</span>
              <span className="font-semibold text-gray-700">
                {format(new Date(item.appliedAt), "d MMM, HH:mm")}
              </span>
              <span className="text-gray-500">by {personName(item.appliedBy)}</span>
              <span className="text-gray-400">
                · {plural((item.changes || []).length, "task")} moved
                {deadlines ? ` · ${plural(deadlines, "deadline")}` : ""}
                {item.scopeProjects?.length ? ` · only ${projectNames(item.scopeProjects)}` : ""}
              </span>

              {canUndo(item) && (
                <span className="ml-auto flex items-center gap-1.5">
                  {confirmId === item._id ? (
                    <>
                      <span className="text-gray-500">Put {plural(moved, "task")} back?</span>
                      <button
                        type="button"
                        data-testid="rebalance-undo-confirm"
                        disabled={busy}
                        onClick={() => onUndo(item._id, () => setConfirmId(null))}
                        className="rounded-lg bg-gray-900 px-2.5 py-1 font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
                      >
                        {busy ? "Undoing…" : "Yes, undo"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmId(null)}
                        className="rounded-lg px-2 py-1 font-semibold text-gray-500 hover:bg-gray-100"
                      >
                        No
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="rebalance-undo"
                      onClick={() => setConfirmId(item._id)}
                      className="flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      <FiRotateCcw /> Undo
                    </button>
                  )}
                </span>
              )}
            </div>

            {(item.undoSkipped || []).length > 0 && (
              <div className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800" data-testid="rebalance-undo-skipped">
                <p className="font-semibold">Left on the new dates:</p>
                <ul className="mt-1 space-y-0.5">
                  {item.undoSkipped.map((skip) => (
                    <li key={`${skip.subTask || skip.task}`}>
                      &quot;{skip.title}&quot;: {skip.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default RebalanceHistory;
