import React from "react";
import { Handle, Position, BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from "@xyflow/react";
import { FiPlay, FiCheckCircle, FiCopy, FiTrash2, FiPlus, FiUsers, FiUser } from "react-icons/fi";
import clsx from "clsx";
import { REQUIREMENTS, stageColor } from "./stages";
import PersonAvatar from "./PersonAvatar";

// Handles sit at the same height on every node so the connectors stay straight
const HANDLE_TOP = 28;
const handleStyle = {
  top: HANDLE_TOP,
  width: 14,
  height: 14,
  background: "#3F8CFF",
  border: "3px solid #fff",
  boxShadow: "0 0 0 1px #3F8CFF",
};

const TerminalNode = ({ Icon, title, text, tone, children }) => (
  <div className="w-[180px] rounded-2xl border border-gray-200 bg-white shadow-sm">
    <div className="h-[56px] flex items-center gap-2.5 px-3">
      <span className={clsx("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", tone)}>
        <Icon className="w-4 h-4" />
      </span>
      <div>
        <p className="text-[12px] font-bold text-gray-800">{title}</p>
        <p className="text-[10px] text-gray-400">{text}</p>
      </div>
    </div>
    {children}
  </div>
);

const StartNode = () => (
  <TerminalNode Icon={FiPlay} title="Start" text="Task is created" tone="bg-green-100 text-green-700">
    <Handle type="source" position={Position.Right} style={handleStyle} />
  </TerminalNode>
);

const EndNode = () => (
  <TerminalNode Icon={FiCheckCircle} title="Done" text="All stages finished" tone="bg-blue-100 text-blue-700">
    <Handle type="target" position={Position.Left} style={handleStyle} />
  </TerminalNode>
);

const NodeButton = ({ label, Icon, onClick, danger }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={clsx(
      "nodrag nopan w-7 h-7 flex items-center justify-center rounded-lg text-gray-400",
      danger ? "hover:text-red-500 hover:bg-red-50" : "hover:text-blue-600 hover:bg-blue-50"
    )}
  >
    <Icon className="w-3.5 h-3.5" />
  </button>
);

const StageNode = ({ data }) => {
  const { stage, index, share, selected, error, person, canDelete, onDuplicate, onRemove } = data;
  const flags = REQUIREMENTS.filter(({ field }) => stage[field]);
  const byRole = stage.mode === "role";
  const missing = byRole ? !stage.role : !person;
  const OwnerIcon = byRole ? FiUsers : FiUser;

  return (
    <div
      className={clsx(
        "w-[260px] rounded-2xl border-2 bg-white shadow-md cursor-grab active:cursor-grabbing",
        error ? "border-red-300" : selected ? "border-blue-500" : "border-gray-100"
      )}
    >
      <Handle type="target" position={Position.Left} style={handleStyle} />

      <div className="h-[52px] flex items-center gap-2 border-b border-gray-100 px-3">
        <span
          className={clsx(
            "w-6 h-6 shrink-0 rounded-lg text-[11px] font-bold flex items-center justify-center",
            stageColor(stage.taskName)
          )}
        >
          {index + 1}
        </span>
        <span
          className={clsx(
            "flex-1 truncate text-[13px] font-bold",
            stage.taskName ? "text-gray-800" : "text-gray-400"
          )}
        >
          {stage.taskName || "Choose the work"}
        </span>
        <NodeButton label="Duplicate stage" Icon={FiCopy} onClick={() => onDuplicate(stage.key)} />
        {canDelete && (
          <NodeButton label="Delete stage" Icon={FiTrash2} danger onClick={() => onRemove(stage.key)} />
        )}
      </div>

      <div className="p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2 min-h-7 text-[12px]">
          {person && (
            <PersonAvatar
              name={person.name}
              photo={person.photo}
              hint={byRole ? "Preferred person" : "Always this person"}
            />
          )}
          {(byRole || missing) && (
            <span className="flex min-w-0 items-center gap-1.5">
              <OwnerIcon className="w-3.5 h-3.5 shrink-0 text-gray-400" />
              <span className={clsx("truncate", missing ? "text-gray-400" : "font-semibold text-gray-700")}>
                {missing ? (byRole ? "No role chosen" : "No person chosen") : stage.role}
              </span>
            </span>
          )}
        </div>

        <div title={`${share}% of the task's time`}>
          <div className="h-1 rounded-full bg-gray-200 overflow-hidden">
            <div className="h-full rounded-full bg-blue-400" style={{ width: `${share}%` }} />
          </div>
          <span className="text-[10px] font-medium text-gray-400">{share}% of time</span>
        </div>

        {flags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {flags.map(({ field, label, tone }) => (
              <span key={field} className={clsx("rounded-md px-1.5 py-0.5 text-[10px] font-bold", tone)}>
                {label}
              </span>
            ))}
          </div>
        )}

        {error && <p className="text-[11px] font-bold text-red-600">{error}</p>}
      </div>

      <Handle type="source" position={Position.Right} style={handleStyle} />
    </div>
  );
};

// A connector with a "+" in the middle that puts a new stage between its two ends
const InsertEdge = ({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }) => {
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  return (
    <>
      <BaseEdge path={path} style={{ stroke: "#3F8CFF", strokeWidth: 2 }} />
      <EdgeLabelRenderer>
        <button
          type="button"
          title="Add a stage here"
          aria-label="Add a stage here"
          onClick={() => data.onInsert(data.index)}
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
          }}
          className="nodrag nopan w-6 h-6 rounded-full border-2 border-blue-500 bg-white text-blue-500 flex items-center justify-center shadow-sm hover:scale-125 transition-transform"
        >
          <FiPlus className="w-3.5 h-3.5" />
        </button>
      </EdgeLabelRenderer>
    </>
  );
};

export const nodeTypes = { start: StartNode, stage: StageNode, end: EndNode };
export const edgeTypes = { insert: InsertEdge };
