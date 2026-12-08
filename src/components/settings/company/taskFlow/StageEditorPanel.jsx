import React from "react";
import {
  FiLayers,
  FiUser,
  FiUsers,
  FiTrash2,
  FiCopy,
  FiArrowLeft,
  FiArrowRight,
  FiX,
} from "react-icons/fi";
import clsx from "clsx";
import SearchableSelect from "./SearchableSelect";
import { REQUIREMENTS, stageError, timeShare } from "./stages";

const DONE_BY = [
  { key: "role", label: "A role", Icon: FiUsers },
  { key: "person", label: "One person", Icon: FiUser },
];

const Field = ({ label, hint, children }) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
    {children}
    {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
  </div>
);

const ActionButton = ({ Icon, label, onClick, disabled, danger }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={clsx(
      "flex items-center justify-center gap-1.5 rounded-lg border border-gray-100 px-2 py-2 text-[11px] font-bold text-gray-600 transition-all disabled:opacity-40 disabled:cursor-default",
      danger ? "enabled:hover:text-red-500 enabled:hover:bg-red-50" : "enabled:hover:bg-gray-50"
    )}
  >
    <Icon className="w-3.5 h-3.5" /> {label}
  </button>
);

// Settings of the stage that is selected on the canvas
const StageEditorPanel = ({
  stage,
  index,
  count,
  totalWeight,
  showErrors,
  categories,
  categoriesLoading,
  positions,
  employees,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
  onClose,
}) => {
  const error = showErrors ? stageError(stage) : "";

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3 shrink-0">
        <h2 className="text-[14px] font-bold text-gray-800">
          Stage {index + 1} <span className="font-medium text-gray-400">of {count}</span>
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stage settings"
          className="p-1 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-gray-600"
        >
          <FiX className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-[11px] font-bold text-red-600">{error}</p>
        )}

        <Field label="Kind of work">
          <SearchableSelect
            options={categories}
            value={stage.taskName}
            onChange={(val) => onChange("taskName", val)}
            placeholder={categoriesLoading ? "Loading..." : "What kind of work is this stage?"}
            valueKey="name"
            labelKey="name"
            icon={<FiLayers className="w-3 h-3" />}
            invalid={showErrors && !stage.taskName.trim()}
          />
        </Field>

        <Field
          label="Done by"
          hint={
            stage.mode === "role"
              ? "The person is chosen from each project's team, the one with the fewest open tasks. A preferred person is used when they are in that team."
              : "Always this person. On a project without them, the stage falls back to their role."
          }
        >
          <div className="inline-flex self-start rounded-lg bg-white border border-gray-200 p-0.5">
            {DONE_BY.map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => onChange("mode", key)}
                className={clsx(
                  "flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all",
                  stage.mode === key
                    ? "bg-blue-500 text-white shadow-sm"
                    : "text-gray-400 hover:text-gray-600"
                )}
              >
                <Icon className="w-3 h-3" /> {label}
              </button>
            ))}
          </div>

          {stage.mode === "role" && (
            <SearchableSelect
              options={positions}
              value={stage.role}
              onChange={(val) => onChange("role", val)}
              placeholder="Role, e.g. Designer"
              valueKey="name"
              labelKey="name"
              icon={<FiUsers className="w-3 h-3" />}
              invalid={showErrors && !stage.role}
            />
          )}
          <div className="flex items-center gap-2">
            <SearchableSelect
              options={employees}
              value={stage.assignee}
              onChange={(val) => onChange("assignee", val)}
              placeholder={stage.mode === "role" ? "Prefer a person (optional)" : "Choose the person"}
              labelKey="label"
              subKey="position"
              invalid={showErrors && stage.mode === "person" && !stage.assignee}
            />
            {stage.mode === "role" && stage.assignee && (
              <button
                type="button"
                onClick={() => onChange("assignee", "")}
                className="text-[10px] font-bold text-gray-400 hover:text-red-500 shrink-0"
              >
                Clear
              </button>
            )}
          </div>
        </Field>

        <Field label="Time weight" hint="How much of the task's time this stage gets, compared with the others.">
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              max={10}
              aria-label="Time weight"
              className="w-20 bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-[12px] font-bold text-gray-700 outline-none focus:border-blue-400"
              value={stage.weightage}
              onChange={(e) =>
                onChange("weightage", Math.min(10, Math.max(0, parseInt(e.target.value, 10) || 0)))
              }
            />
            <span className="text-[11px] text-gray-400">
              ≈ {timeShare(stage, totalWeight)}% of the time
            </span>
          </div>
        </Field>

        <Field label="Requirements">
          {REQUIREMENTS.map(({ field, label }) => (
            <label key={field} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="w-3.5 h-3.5 accent-blue-500"
                checked={stage[field]}
                onChange={(e) => onChange(field, e.target.checked)}
              />
              <span className="text-[12px] font-semibold text-gray-600">{label}</span>
            </label>
          ))}
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-gray-100 p-3 shrink-0">
        <ActionButton Icon={FiArrowLeft} label="Move earlier" onClick={() => onMove(-1)} disabled={index === 0} />
        <ActionButton Icon={FiArrowRight} label="Move later" onClick={() => onMove(1)} disabled={index === count - 1} />
        <ActionButton Icon={FiCopy} label="Duplicate" onClick={onDuplicate} />
        <ActionButton Icon={FiTrash2} label="Delete" onClick={onRemove} disabled={count === 1} danger />
      </div>
    </div>
  );
};

export default StageEditorPanel;
