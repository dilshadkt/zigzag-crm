export const OTHER_STATUS = {
  pending: { label: "Waiting for approval", cls: "bg-amber-50 text-amber-700" },
  approving: { label: "Being approved", cls: "bg-amber-50 text-amber-700" },
  clarify: { label: "Question asked", cls: "bg-blue-50 text-blue-700" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
  linked: { label: "Already had a task", cls: "bg-slate-100 text-slate-600" },
  rejected: { label: "Not approved", cls: "bg-red-50 text-red-700" },
  withdrawn: { label: "Removed", cls: "bg-slate-100 text-slate-600" },
};
export const HISTORY = {
  added: "Added", changed: "Changed", answered: "Answered", linked: "Linked to a task", asked: "Asked", approved: "Approved", rejected: "Not approved", withdrawn: "Removed", cash: "Money confirmed by Accounts",
};
export const place = (w) => w.projectName || "Internal";
export const categoryText = (w) => w.categoryName || `Other${w.suggestedCategory ? `: ${w.suggestedCategory}` : ""}`;
export const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
