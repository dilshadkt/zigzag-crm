import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import { FiAlertTriangle, FiCheckSquare, FiExternalLink, FiGitMerge, FiList, FiRepeat, FiUserCheck, FiX } from "react-icons/fi";
import { useApplyHandover, useHandover, canJustRemove } from "./api";
import { describeSchedule } from "../../components/shared/RecurrenceFields/recurrence";

// Who takes a leaving employee's work. Opened from "Remove employee" on the
// profile (mode "remove": hand over, then remove) and from the dashboard's
// "Needs your attention" for people who already left (mode "attention").
// Nothing changes until the button is pressed.

const KEEP = "";
const REMOVE = "__remove__";

const SECTIONS = [
  {
    key: "rules",
    match: (i) => i.type === "rule",
    title: "Recurring work",
    hint: "Keeps creating new tasks for them until someone takes it over",
    Icon: FiRepeat,
    urgent: true,
  },
  {
    key: "orphans",
    match: (i) => i.type === "task" && i.unassigned,
    title: "Recurring tasks with nobody on them",
    hint: "Created after they left, so no one was assigned",
    Icon: FiAlertTriangle,
    urgent: true,
  },
  { key: "subTasks", match: (i) => i.type === "subTask", title: "Open tasks", hint: "Due today or later (past-due tasks are left out)", Icon: FiList },
  {
    key: "tasks",
    match: (i) => i.type === "task" && !i.unassigned,
    title: "Main tasks that list them",
    hint: "The people shown on the task card",
    Icon: FiCheckSquare,
  },
  {
    key: "flowStages",
    match: (i) => i.type === "flowStage",
    title: "Task flow stages",
    hint: "Stages that name them as the preferred person",
    Icon: FiGitMerge,
  },
  { key: "checklists", match: (i) => i.type === "checklist", title: "Daily checklist", hint: "Project checklist items", Icon: FiCheckSquare },
];

const keyOf = (item) => `${item.type}:${item.id}`;
const firstName = (name) => String(name || "").split(" ")[0] || name;
const dayLabel = (key) =>
  key ? new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Where each item lives, opened in a new tab so the choices here are kept
const linkOf = (item) => {
  switch (item.type) {
    case "subTask":
      if (!item.parentTaskId) return null;
      return item.projectId
        ? `/projects/${item.projectId}/${item.parentTaskId}?subTaskId=${item.id}`
        : `/tasks/${item.parentTaskId}?subTaskId=${item.id}`;
    case "task":
      return item.projectId ? `/projects/${item.projectId}/${item.id}` : `/tasks/${item.id}`;
    case "rule":
      return item.projectId ? `/projects/${item.projectId}/edit` : null; // recurring work is set in the project form
    case "flowStage":
      return "/settings/company";
    case "checklist":
      return item.projectId ? `/projects/${item.projectId}` : null;
    default:
      return null;
  }
};

const removeLabel = (item, leaverName) => {
  if (item.type === "flowStage") return `Clear: pick a ${item.role} by role`;
  if (item.type === "rule" && !item.otherAssignees) return `Remove ${firstName(leaverName)} (the flow picks people)`;
  if (item.type === "checklist") return `Remove ${firstName(leaverName)} (unassigned)`;
  return `Remove ${firstName(leaverName)} only (${item.otherNames?.join(", ") || "others"} stay${item.otherAssignees === 1 ? "s" : ""})`;
};

const CandidateOptions = ({ candidates }) => {
  const groups = [
    ["position", "Same position"],
    ["department", "Same department"],
    ["other", "Everyone else"],
  ];
  return groups.map(([match, label]) => {
    const people = candidates.filter((c) => c.match === match);
    if (!people.length) return null;
    return (
      <optgroup key={match} label={label}>
        {people.map((c) => (
          <option key={c._id} value={c._id}>
            {c.name}
            {c.position ? ` · ${c.position}` : ""} · {c.open} open
          </option>
        ))}
      </optgroup>
    );
  });
};

const ItemDetail = ({ item }) => {
  const parts = [];
  if (item.type === "rule") {
    parts.push(describeSchedule(item.schedule));
    if (item.nextRunDate) parts.push(`next ${dayLabel(item.nextRunDate)}`);
    if (item.hasFlow) parts.push(`flow: ${item.flowName || "yes"}`);
  }
  if (item.type === "subTask" && item.parentTitle) parts.push(item.parentTitle);
  if (item.type === "checklist") parts.push(item.frequency);
  if (item.projectName) parts.push(item.projectName);
  if (item.fromRecurring && item.type !== "rule") parts.push("recurring");
  if (item.otherNames?.length) parts.push(`with ${item.otherNames.join(", ")}`);
  if (item.dueKey) parts.unshift(`Due ${dayLabel(item.dueKey)}`);
  return <p className="truncate text-[11px] text-slate-500">{parts.join(" · ")}</p>;
};

const HandoverPanel = ({ employeeId, name, mode = "attention", onClose, onRemove, removing = false }) => {
  const { data, isLoading, error } = useHandover(employeeId);
  const apply = useApplyHandover(employeeId);
  const [bulk, setBulk] = useState(KEEP);
  const [choice, setChoice] = useState({}); // item key -> person id, REMOVE or KEEP
  const [errors, setErrors] = useState({});

  const leaver = data?.leaver;
  const leaverName = leaver?.name || name || "This employee";
  const items = useMemo(() => data?.items || [], [data]);
  const candidates = useMemo(() => data?.candidates || [], [data]);

  const effective = (item) => {
    const own = choice[keyOf(item)];
    if (own !== undefined) return own;
    return bulk;
  };
  const chosen = items.filter((item) => effective(item) !== KEEP);
  const urgentLeft = items.filter((i) => (i.type === "rule" || (i.type === "task" && i.unassigned)) && effective(i) === KEEP);
  const busy = apply.isPending || apply.isLoading || removing;

  const submit = async ({ thenRemove }) => {
    setErrors({});
    if (chosen.length) {
      const assignments = chosen.map((item) => {
        const value = effective(item);
        return { type: item.type, id: item.id, to: value === REMOVE ? null : value };
      });
      try {
        const result = await apply.mutateAsync(assignments);
        if (result.skipped?.length) {
          toast(`${result.message}. ${plural(result.skipped.length, "item")} changed meanwhile.`, { icon: "⚠️" });
        } else {
          toast.success(result.message || "Handed over");
        }
        setChoice({});
        setBulk(KEEP);
      } catch (err) {
        // apiClient rejects with the server body
        const list = err?.errors || [];
        if (list.length) setErrors(Object.fromEntries(list.map((e) => [e.key, e.message])));
        toast.error(err?.message || "Could not hand over their work");
        return;
      }
    }
    if (thenRemove) onRemove?.();
    else if (!chosen.length) toast("Choose who takes at least one item", { icon: "ℹ️" });
  };

  const removeMode = mode === "remove";
  const nothingHeld = !isLoading && !error && items.length === 0;

  return (
    <div className="fixed inset-0 z-[81] flex items-center justify-center bg-slate-900/40 p-3 backdrop-blur-sm" onClick={busy ? undefined : onClose}>
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-[24px] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        data-testid="handover-panel"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-800">
              {removeMode ? `Remove ${leaverName}` : `Hand over ${leaverName}'s work`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {removeMode
                ? "Choose who takes their work first. They can no longer log in, are taken off all projects, and their history is kept. You can restore them from Employees → Former."
                : leaver && !leaver.exists
                ? "This employee was deleted, but work is still assigned to them."
                : `${firstName(leaverName)} has left the company, but work is still assigned to them.`}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-xl bg-slate-50 p-2 text-slate-400 hover:text-slate-600" aria-label="Close">
            <FiX />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {isLoading && <p className="py-10 text-center text-sm text-slate-400">Loading their work…</p>}
          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error.message || "Could not load their work"}</p>
          )}
          {nothingHeld && (
            <div className="flex flex-col items-center gap-2 py-10 text-center" data-testid="handover-empty">
              <FiUserCheck className="h-8 w-8 text-emerald-500" />
              <p className="text-sm font-semibold text-slate-700">Nothing to hand over</p>
              <p className="text-xs text-slate-500">No open tasks, recurring work, flow stages or checklist items.</p>
            </div>
          )}

          {items.length > 0 && (
            <>
              <div className="mb-4 flex flex-col gap-2 rounded-2xl bg-indigo-50/70 p-3 sm:flex-row sm:items-center">
                <label htmlFor="handover-bulk" className="shrink-0 text-xs font-bold text-indigo-900">
                  Give everything to
                </label>
                <select
                  id="handover-bulk"
                  value={bulk}
                  onChange={(e) => {
                    setBulk(e.target.value);
                    setChoice({});
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm"
                  data-testid="handover-bulk"
                >
                  <option value={KEEP}>Choose a person…</option>
                  <CandidateOptions candidates={candidates} />
                </select>
                <p className="text-[11px] text-indigo-800/70 sm:max-w-[180px]">You can still change single items below</p>
              </div>

              {SECTIONS.map((section) => {
                const rows = items.filter(section.match);
                if (!rows.length) return null;
                return (
                  <section key={section.key} className="mb-4" data-testid={`handover-section-${section.key}`}>
                    <div className="mb-1.5 flex items-center gap-2">
                      <section.Icon className={`h-4 w-4 ${section.urgent ? "text-red-500" : "text-slate-400"}`} />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        {section.title} <span className="text-slate-400">({rows.length})</span>
                      </h3>
                      <span className="hidden truncate text-[11px] text-slate-400 sm:inline">{section.hint}</span>
                    </div>
                    <ul className="flex flex-col gap-1.5">
                      {rows.map((item) => {
                        const key = keyOf(item);
                        const value = effective(item);
                        const removable = canJustRemove(item);
                        // The bulk person can't apply where the leaver must be replaced but bulk is "remove"
                        const shown = value === REMOVE && !removable ? KEEP : value;
                        return (
                          <li
                            key={key}
                            className={`flex flex-col gap-2 rounded-xl border px-3 py-2 sm:flex-row sm:items-center ${
                              errors[key] ? "border-red-300 bg-red-50/40" : "border-slate-100"
                            }`}
                            data-testid="handover-item"
                            data-type={item.type}
                          >
                            <div className="min-w-0 flex-1">
                              {linkOf(item) ? (
                                <a
                                  href={linkOf(item)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block truncate text-[13px] font-semibold text-slate-800 hover:text-[#3F8CFF] hover:underline"
                                  title={`Open ${item.title} in a new tab`}
                                  data-testid="handover-item-link"
                                >
                                  {item.title}
                                  <FiExternalLink className="ml-1 inline h-3 w-3 align-[-1px] text-slate-400" />
                                </a>
                              ) : (
                                <p className="truncate text-[13px] font-semibold text-slate-800" title={item.title}>
                                  {item.title}
                                </p>
                              )}
                              <ItemDetail item={item} />
                              {errors[key] && <p className="text-[11px] font-semibold text-red-600">{errors[key]}</p>}
                            </div>
                            <select
                              value={shown}
                              onChange={(e) => setChoice((prev) => ({ ...prev, [key]: e.target.value }))}
                              className={`w-full shrink-0 rounded-lg border px-2 py-1.5 text-xs sm:w-64 ${
                                shown === KEEP ? "border-slate-200 text-slate-500" : "border-emerald-300 bg-emerald-50 text-emerald-800"
                              }`}
                              aria-label={`Who takes ${item.title}`}
                              data-testid="handover-choice"
                            >
                              <option value={KEEP}>Leave as is</option>
                              {removable && <option value={REMOVE}>{removeLabel(item, leaverName)}</option>}
                              <CandidateOptions candidates={candidates} />
                            </select>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-100 p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-[11px] text-slate-500" data-testid="handover-summary">
            {items.length > 0 && `${chosen.length} of ${plural(items.length, "item")} will be handed over`}
            {urgentLeft.length > 0 && (
              <span className="ml-1 font-semibold text-red-600">
                · {plural(urgentLeft.length, "recurring item")} left with no one
              </span>
            )}
          </p>
          {removeMode ? (
            <>
              <button
                type="button"
                onClick={() => onRemove?.()}
                disabled={busy || isLoading}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                data-testid="handover-remove-only"
              >
                {items.length ? "Remove without handing over" : "Remove"}
              </button>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => submit({ thenRemove: true })}
                  disabled={busy || !chosen.length}
                  className="rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50"
                  data-testid="handover-apply-remove"
                >
                  {busy ? "Working…" : "Hand over & remove"}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                {nothingHeld ? "Close" : "Cancel"}
              </button>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => submit({ thenRemove: false })}
                  disabled={busy || !chosen.length}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  data-testid="handover-apply"
                >
                  {busy ? "Working…" : `Hand over ${chosen.length || ""}`.trim()}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

HandoverPanel.propTypes = {
  employeeId: PropTypes.string.isRequired,
  name: PropTypes.string,
  mode: PropTypes.oneOf(["remove", "attention"]),
  onClose: PropTypes.func.isRequired,
  onRemove: PropTypes.func,
  removing: PropTypes.bool,
};

CandidateOptions.propTypes = { candidates: PropTypes.array.isRequired };
ItemDetail.propTypes = { item: PropTypes.object.isRequired };

export default HandoverPanel;
