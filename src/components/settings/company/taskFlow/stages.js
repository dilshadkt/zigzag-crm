// Stage data shared by the pipeline canvas and its side panel.

const STAGE_COLORS = {
  content: "bg-purple-100 text-purple-700",
  design: "bg-pink-100 text-pink-700",
  publish: "bg-green-100 text-green-700",
  campaign: "bg-orange-100 text-orange-700",
  motion: "bg-blue-100 text-blue-700",
  "video editing": "bg-indigo-100 text-indigo-700",
  "video shooting": "bg-teal-100 text-teal-700",
};

const PALETTE = Object.values(STAGE_COLORS);

// Work types without a set colour always get the same one, worked out from the name
export const stageColor = (taskName) => {
  const name = String(taskName || "").toLowerCase();
  if (!name) return "bg-gray-100 text-gray-600";
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  return STAGE_COLORS[name] || PALETTE[sum % PALETTE.length];
};

// Client-only id so a stage keeps its identity while it is moved around
let nextKey = 0;
const newKey = () => `stage-${++nextKey}`;

export const emptyStage = () => ({
  key: newKey(),
  taskName: "",
  mode: "role", // "role": picked from each project's team | "person": always this person
  role: "",
  assignee: "",
  weightage: 1,
  requiresClientApproval: false,
  requiresWorkLink: false,
  requiresCampaignReport: false,
});

export const copyStage = (stage) => ({ ...stage, key: newKey() });

export const stageFromFlow = (flow) => ({
  key: newKey(),
  taskName: flow.taskName || "",
  // Flows saved before roles existed only have a person
  mode: flow.role || !flow.assignee ? "role" : "person",
  role: flow.role || "",
  assignee: flow.assignee?._id || flow.assignee || "",
  weightage: flow.weightage !== undefined ? flow.weightage : 1,
  requiresClientApproval: !!flow.requiresClientApproval,
  requiresWorkLink: !!flow.requiresWorkLink,
  requiresCampaignReport:
    !!flow.requiresCampaignReport || String(flow.taskName || "").toLowerCase() === "campaign",
});

export const stageError = (stage) => {
  if (!stage.taskName.trim()) return "Choose what kind of work this stage is";
  if (stage.mode === "role" && !stage.role) return "Choose the role that does this stage";
  if (stage.mode === "person" && !stage.assignee) return "Choose the person who does this stage";
  return "";
};

export const toPayload = (name, stages) => ({
  name: name.trim(),
  flows: stages.map(({ key: _key, mode, role, assignee, ...rest }) => ({
    ...rest,
    // Role stages may still prefer a person; person stages are fixed to them
    role: mode === "role" ? role : "",
    assignee: assignee || null,
  })),
});

export const timeShare = (stage, totalWeight) =>
  totalWeight > 0 ? Math.round(((Number(stage.weightage) || 0) / totalWeight) * 100) : 0;

export const REQUIREMENTS = [
  { field: "requiresClientApproval", label: "Client review", tone: "bg-blue-50 text-blue-600" },
  { field: "requiresWorkLink", label: "Work link required", tone: "bg-purple-50 text-purple-600" },
  { field: "requiresCampaignReport", label: "Campaign report", tone: "bg-indigo-50 text-indigo-600" },
];
