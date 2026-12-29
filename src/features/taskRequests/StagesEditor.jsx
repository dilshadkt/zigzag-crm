import React from "react";
import { FiArrowDown, FiPlus, FiTrash2 } from "react-icons/fi";
import { btnSmall, inputCls } from "../accounts/components/ui";

/**
 * The stages of a flow: who does each one and by when. Each waits for the one
 * before it. Stages can be added or left out; a reviewer has the last word.
 */
const StagesEditor = ({ stages, onChange, people = [], warnings = [], min, max }) => {
  const set = (index, patch) => onChange(stages.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const add = () => {
    const last = stages[stages.length - 1];
    onChange([...stages, { taskName: "", flowIndex: null, assignee: "", startDay: last?.dueDay || min, dueDay: max }]);
  };
  return (
    <div>
      <ol className="space-y-1">
        {stages.map((stage, index) => {
          const notes = warnings.filter((w) => w.stage === index);
          return (
            <li key={index}>
              {index > 0 && <FiArrowDown className="mx-auto my-1 text-slate-300" aria-hidden="true" />}
              <div className={`rounded-xl border p-3 ${notes.length ? "border-amber-200 bg-amber-50/40" : "border-slate-200"}`} data-testid="stage">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 shrink-0 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center">{index + 1}</span>
                  {stage.flowIndex === null ? (
                    <input className={inputCls} maxLength={200} placeholder="Stage name" aria-label={`Name of stage ${index + 1}`} value={stage.taskName} onChange={(e) => set(index, { taskName: e.target.value })} />
                  ) : (
                    <p className="flex-1 min-w-0 text-sm font-semibold text-slate-800 break-words">{stage.taskName}</p>
                  )}
                  {stages.length > 1 && (
                    <button type="button" className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" aria-label={`Leave out ${stage.taskName || `stage ${index + 1}`}`} onClick={() => onChange(stages.filter((_, i) => i !== index))}>
                      <FiTrash2 />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1.4fr)_1fr_1fr] gap-2 mt-2">
                  <select className={`${inputCls} col-span-2 sm:col-span-1`} aria-label={`Person for ${stage.taskName || `stage ${index + 1}`}`} value={stage.assignee || ""} onChange={(e) => set(index, { assignee: e.target.value })}>
                    <option value="">Choose a person</option>
                    {people.map((p) => (
                      <option key={p._id} value={p._id}>{p.position ? `${p.name} (${p.position})` : p.name}</option>
                    ))}
                  </select>
                  <input type="date" className={inputCls} aria-label={`Start of ${stage.taskName}`} min={min} max={max} value={stage.startDay} onChange={(e) => set(index, { startDay: e.target.value })} />
                  <input type="date" className={inputCls} aria-label={`Due date of ${stage.taskName}`} min={min} max={max} value={stage.dueDay} onChange={(e) => set(index, { dueDay: e.target.value })} />
                </div>
                {notes.map((w) => <p key={w.code} className="text-xs text-amber-700 mt-2">{w.text}</p>)}
              </div>
            </li>
          );
        })}
      </ol>
      <button type="button" className={`${btnSmall} mt-3`} onClick={add}><FiPlus /> Add a stage</button>
    </div>
  );
};

export default StagesEditor;
