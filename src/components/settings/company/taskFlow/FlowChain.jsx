import React from "react";
import { FiPlay, FiCheck, FiUsers, FiSend, FiLink, FiFlag } from "react-icons/fi";
import clsx from "clsx";
import { stageColor } from "./stages";
import PersonAvatar from "./PersonAvatar";
import "./flowAnimation.css";

// The pulse crosses one connector in this long, then moves to the next
const STEP_SECONDS = 0.96;
// Matches the 12% travel slice in the tf-pulse keyframes (0.96s of 8 steps)
const MIN_STEPS = 8;

const personName = (user) =>
  user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.name || "" : "";

const Port = ({ side, active }) => (
  <span
    className={clsx(
      "absolute top-1/2 z-10 w-2.5 h-2.5 -mt-[5px] rounded-full border-2 bg-white",
      side === "left" ? "-left-[5px]" : "-right-[5px]",
      active ? "border-blue-500" : "border-gray-300"
    )}
  />
);

const Connector = ({ index, count, active }) => {
  // Long chains stretch the cycle, so the trip keeps its share of it
  const cycle = Math.max(count, MIN_STEPS) * STEP_SECONDS;
  const color = active ? "#3f8cff" : "#94a3b8";

  return (
    <div className="relative self-center w-10 h-3 shrink-0" aria-hidden="true">
      <svg width="100%" height="100%" className="block overflow-visible">
        <line
          x1="0"
          y1="6"
          x2="100%"
          y2="6"
          stroke={color}
          strokeWidth="2"
          className={active ? "tf-dash" : undefined}
          strokeDasharray={active ? undefined : "4 4"}
        />
      </svg>
      <svg width="8" height="10" viewBox="0 0 8 10" className="absolute right-1 top-1/2 -mt-[5px]">
        <path d="M0 0L8 5L0 10Z" fill={color} />
      </svg>
      {active && (
        <span
          className="tf-pulse"
          style={{ "--tf-cycle": `${cycle}s`, "--tf-delay": `${index * STEP_SECONDS}s` }}
        />
      )}
    </div>
  );
};

const Terminal = ({ Icon, label, tone, side, active }) => (
  <div className="relative self-center shrink-0 flex flex-col items-center gap-1 rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5">
    <span className={clsx("w-7 h-7 rounded-full flex items-center justify-center", tone)}>
      <Icon className="w-3.5 h-3.5" />
    </span>
    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">{label}</span>
    <Port side={side} active={active} />
  </div>
);

// One stage of a flow: what it is, who does it, how much of the timeline it takes.
const StageCard = ({ stage, index, totalWeight, active, photos }) => {
  const pinnedName = personName(stage.assignee);
  const share = totalWeight > 0 ? Math.round(((stage.weightage ?? 1) / totalWeight) * 100) : null;
  const flags = [
    stage.requiresClientApproval && { Icon: FiSend, label: "Client review before done", tone: "text-blue-500" },
    stage.requiresWorkLink && { Icon: FiLink, label: "Work link required", tone: "text-purple-500" },
    stage.requiresCampaignReport && { Icon: FiFlag, label: "Campaign report required", tone: "text-indigo-500" },
  ].filter(Boolean);

  return (
    <div className="relative w-[170px] shrink-0 rounded-2xl border border-gray-200 bg-gray-50 p-3 flex flex-col gap-2 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
      <Port side="left" active={active} />
      <Port side="right" active={active} />

      <div className="flex items-start gap-2">
        <span
          className={clsx(
            "w-6 h-6 shrink-0 rounded-lg text-[11px] font-bold flex items-center justify-center",
            stageColor(stage.taskName)
          )}
        >
          {index + 1}
        </span>
        <span className="text-[13px] font-bold text-gray-800 leading-tight break-words min-w-0">
          {stage.taskName}
        </span>
      </div>

      <div className="flex items-center gap-2 min-h-7">
        {pinnedName && (
          <PersonAvatar
            name={pinnedName}
            photo={photos?.get(stage.assignee?._id)}
            hint={stage.role ? "Preferred person" : "Always this person"}
          />
        )}
        {stage.role && (
          <span
            className="inline-flex min-w-0 items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700"
            title={`${stage.role}: picked from the project's team by role`}
          >
            <FiUsers className="w-3 h-3 shrink-0" />
            <span className="truncate">{stage.role}</span>
          </span>
        )}
        {flags.length > 0 && (
          <div className="ml-auto flex items-center gap-1 shrink-0">
            {flags.map(({ Icon, label, tone }) => (
              <span key={label} title={label}>
                <Icon className={clsx("w-3 h-3", tone)} />
              </span>
            ))}
          </div>
        )}
      </div>

      {share !== null && (
        <div className="mt-auto pt-1" title={`${share}% of the task's time`}>
          <div className="h-1 rounded-full bg-gray-200 overflow-hidden">
            <div className="h-full rounded-full bg-blue-400" style={{ width: `${share}%` }} />
          </div>
          <span className="text-[10px] font-medium text-gray-400">{share}% of time</span>
        </div>
      )}
    </div>
  );
};

// A flow drawn as connected nodes: Start -> stages -> Done. Scrolls sideways when long.
const FlowChain = ({ stages, active, photos }) => {
  const totalWeight = stages.reduce((sum, stage) => sum + (stage.weightage ?? 1), 0);
  const connectors = stages.length + 1;

  return (
    <div className={clsx("overflow-x-auto pt-1 pb-2", !active && "opacity-70")}>
      <div className="flex w-max items-stretch">
        <Terminal Icon={FiPlay} label="Start" tone="bg-green-100 text-green-700" side="right" active={active} />
        {stages.map((stage, index) => (
          <React.Fragment key={stage._id || index}>
            <Connector index={index} count={connectors} active={active} />
            <StageCard
              stage={stage}
              index={index}
              totalWeight={totalWeight}
              active={active}
              photos={photos}
            />
          </React.Fragment>
        ))}
        <Connector index={stages.length} count={connectors} active={active} />
        <Terminal Icon={FiCheck} label="Done" tone="bg-blue-100 text-blue-700" side="left" active={active} />
      </div>
    </div>
  );
};

export default FlowChain;
