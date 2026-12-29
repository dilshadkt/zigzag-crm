import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { toast } from "react-hot-toast";
import { IoClose } from "react-icons/io5";
import { FiAlertTriangle, FiCalendar, FiCheckCircle, FiChevronDown, FiChevronRight, FiRefreshCw } from "react-icons/fi";
import { useApplyMonthPlan, useMonthPlanDecision, useMonthPlanHistory, useMonthPlanPreview } from "./api";
import ExcludedClients from "./ExcludedClients";
import PlanGrid from "./PlanGrid";
import PlanReconciliation, { PartialApproval } from "./PlanReconciliation";
import { dayLabel, errorBody, errorMessage, keyToDate, plural } from "../calender/components/rebalance/helpers";
import { formatDuration } from "../../utils/workHours";

const BATCH = 150; // the server takes at most 150 tasks per call

const firstName = (name) => String(name || "").split(" ")[0] || name;

const problemText = (row) => {
  const problem = row.problem;
  if (!problem) return null;
  if (problem.code === "no_flow") return "Blocked: no task flow. Pick one to plan these, or mark them not needed this month.";
  if (problem.code === "flow_gone") return "Its task flow was removed. Pick another.";
  if (problem.code === "empty_flow") return "Its task flow has no stages.";
  if (problem.code === "no_people") {
    return `Nobody can do "${problem.taskName}"${problem.role ? ` (${problem.role})` : ""}. Add one to ${row.projectName}'s team.`;
  }
  return "This work cannot be planned.";
};

const unplacedText = (item) => {
  if (item.code === "month_over") return "No working days left this month";
  if (item.code === "away") return `Everyone who can do "${item.taskName}" is off or on leave on the days it needs`;
  if (item.code === "no_time") return `Not enough days for "${item.taskName}" before the next stage has to start`;
  return `No ${item.role || "one"} has room for "${item.taskName}" in time`;
};

const Section = ({ title, hint, children, testId, right }) => (
  <section data-testid={testId}>
    <div className="mb-2 flex flex-wrap items-baseline gap-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">{title}</h3>
      {hint && <span className="text-[11px] text-gray-400">{hint}</span>}
      {right && <div className="ml-auto">{right}</div>}
    </div>
    {children}
  </section>
);

const StageChip = ({ stage }) => (
  <span
    className="inline-flex items-center gap-1 rounded-md bg-gray-50 px-1.5 py-0.5 text-[10px] text-gray-600"
    title={`${stage.taskName}: ${stage.name}, due ${dayLabel(stage.dueKey)}${
      stage.startKey !== stage.dueKey ? ` (from ${dayLabel(stage.startKey)})` : ""
    } · about ${formatDuration(stage.minutes)}${stage.onTeam ? "" : " · not on this client's team"}`}
  >
    <span className="font-semibold text-gray-700">{stage.taskName}</span>
    {firstName(stage.name)}
    <span className="text-gray-400">{format(keyToDate(stage.dueKey), "d MMM")}</span>
    {!stage.onTeam && <span className="rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-700">Not on team</span>}
  </span>
);

const RowCard = ({ row, items, unplaced, flows, excluded, onToggleItem, onToggleRow, onChange, countDraft, onCountDraft, onUseTask, onNotNeeded, deciding }) => {
  const [open, setOpen] = useState(false);
  const problem = problemText(row);
  const chosen = items.filter((i) => !excluded.has(i.key)).length;
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm" data-testid="plan-row" data-row={row.rowKey}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <input
            type="checkbox"
            checked={!row.skipped}
            onChange={() => onChange({ skip: !row.skipped })}
            className="h-4 w-4 rounded text-indigo-600"
            data-testid="plan-row-include"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-gray-800">
              {row.projectName} · {row.label}
            </span>
            <span className="block text-[11px] text-gray-500">
              {row.quotaLeft} of {row.total} still to make
              {row.categoryName ? ` · ${row.categoryName}` : ""}
              {row.categoryMinutes ? ` · about ${formatDuration(row.categoryMinutes)} each` : ""}
            </span>
          </span>
        </label>
        <label className="flex items-center gap-1.5 text-[11px] text-gray-500">
          Plan
          <input
            type="number"
            min={0}
            max={row.quotaLeft}
            value={countDraft ?? row.wanted}
            onChange={(e) => onCountDraft(e.target.value)}
            disabled={row.skipped}
            className="w-14 rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-800 disabled:bg-gray-50"
            data-testid="plan-row-count"
          />
        </label>
        <select
          value={row.flowId || ""}
          onChange={(e) => onChange({ flowId: e.target.value })}
          className="max-w-[12rem] rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-700"
          data-testid="plan-row-flow"
        >
          <option value="">No task flow</option>
          {flows.map((flow) => (
            <option key={flow._id} value={flow._id}>
              {flow.name}
            </option>
          ))}
        </select>
      </div>

      {!row.skipped &&
        row.existing.map((task) => (
          <div
            key={task.taskId}
            className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-1.5 text-[11px] text-indigo-800"
            data-testid="plan-row-existing"
          >
            <span className="min-w-0 flex-1">
              <b>{task.title}</b>
              {task.dueKey ? ` (due ${dayLabel(task.dueKey)})` : ""} is the same kind of work, but saved as extra. Is it this
              package work?
            </span>
            <button
              type="button"
              onClick={() => onUseTask(task)}
              disabled={deciding}
              className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              title="No new task is made. This one counts in the package instead of as extra work."
              data-testid="plan-use-existing"
            >
              Yes, count this task
            </button>
          </div>
        ))}

      {!row.skipped && (
        <button
          type="button"
          onClick={onNotNeeded}
          disabled={deciding}
          className="mt-2 text-[11px] font-semibold text-gray-500 underline hover:text-gray-700 disabled:opacity-50"
          title="Hides this work for this month only. The client's package stays the same."
          data-testid="plan-not-needed"
        >
          Not needed this month
        </button>
      )}

      {problem && !row.skipped && row.quotaLeft > row.existing.length && (
        <p
          className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-100 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800"
          data-testid="plan-row-problem"
        >
          <FiAlertTriangle className="mt-0.5 shrink-0" />
          {problem}
        </p>
      )}

      {(items.length > 0 || unplaced.length > 0) && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
          data-testid="plan-row-toggle"
        >
          {open ? <FiChevronDown /> : <FiChevronRight />}
          {plural(items.length, "task")} planned
          {items.length && chosen !== items.length ? ` (${chosen} ticked)` : ""}
          {unplaced.length ? ` · ${unplaced.length} can't fit` : ""}
          {items.length ? ` · due ${format(keyToDate(items[0].dueKey), "d MMM")} to ${format(keyToDate(items.at(-1).dueKey), "d MMM")}` : ""}
        </button>
      )}

      {open && (
        <div className="mt-2 space-y-1">
          {items.length > 1 && (
            <button
              type="button"
              onClick={() => onToggleRow(items, chosen !== items.length)}
              className="text-[10px] font-semibold text-gray-500 hover:text-gray-700"
            >
              {chosen === items.length ? "Untick all" : "Tick all"}
            </button>
          )}
          {items.map((item) => (
            <label
              key={item.key}
              className={`flex cursor-pointer flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 ${
                excluded.has(item.key) ? "border-gray-100 bg-gray-50 opacity-60" : "border-gray-100"
              }`}
              data-testid="plan-item"
              data-key={item.key}
            >
              <input
                type="checkbox"
                checked={!excluded.has(item.key)}
                onChange={() => onToggleItem(item.key)}
                className="h-3.5 w-3.5 rounded text-indigo-600"
                data-testid="plan-item-check"
              />
              <span className="w-20 shrink-0 text-xs font-semibold text-gray-800">{item.title}</span>
              <span className="w-24 shrink-0 text-[11px] text-gray-500">Due {dayLabel(item.dueKey)}</span>
              <span className="flex flex-wrap gap-1">
                {item.stages.map((stage) => (
                  <StageChip key={stage.index} stage={stage} />
                ))}
              </span>
              {item.mode === "capacity" && (
                <span
                  className="rounded bg-amber-100 px-1.5 text-[9px] font-bold uppercase text-amber-700"
                  title="Someone's day goes past 80% for this task"
                >
                  Fills a day
                </span>
              )}
            </label>
          ))}
          {unplaced.map((item) => (
            <div
              key={item.key}
              className="flex items-center gap-2 rounded-lg border border-red-100 bg-red-50/60 px-2 py-1.5 text-[11px] text-red-700"
              data-testid="plan-unplaced"
            >
              <FiAlertTriangle className="shrink-0" />
              <span className="font-semibold">{item.title}</span>
              {unplacedText(item)}. Add it by hand or plan fewer.
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Plans a month: what is left of each client's quota becomes dated tasks, each
 * stage given to someone on the client's team with room that day. Nothing is
 * created until "Create".
 */
const MonthPlannerPanel = ({ month, onClose }) => {
  const [overrides, setOverrides] = useState({});
  const [countDrafts, setCountDrafts] = useState({});
  const [excluded, setExcluded] = useState(() => new Set());
  const [progress, setProgress] = useState(null);
  const [errors, setErrors] = useState([]);
  const [result, setResult] = useState(null);
  const [approvedPartial, setApprovedPartial] = useState(null);

  const previewQuery = useMonthPlanPreview({ month, overrides });
  const historyQuery = useMonthPlanHistory({ month });
  const applyMutation = useApplyMonthPlan();
  const decision = useMonthPlanDecision();
  const plan = previewQuery.data;
  const activeRows = (plan?.rows || []).filter((row) => !row.notNeeded);
  const notNeededRows = (plan?.rows || []).filter((row) => row.notNeeded);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && !progress && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, progress]);

  // Counts typed in a box are sent once typing stops
  useEffect(() => {
    const keys = Object.keys(countDrafts);
    if (!keys.length) return undefined;
    const timer = setTimeout(() => {
      setOverrides((prev) => {
        const next = { ...prev };
        keys.forEach((rowKey) => {
          const value = countDrafts[rowKey];
          if (value === "" || !Number.isFinite(Number(value))) return;
          next[rowKey] = { ...next[rowKey], count: Math.max(0, Math.floor(Number(value))) };
        });
        return next;
      });
      setCountDrafts({});
    }, 500);
    return () => clearTimeout(timer);
  }, [countDrafts]);

  // A new plan has new tasks: forget ticks of ones that are gone
  useEffect(() => {
    if (!plan?.items) return;
    const keys = new Set(plan.items.map((i) => i.key));
    setExcluded((prev) => new Set([...prev].filter((key) => keys.has(key))));
  }, [plan]);

  const itemsByRow = useMemo(() => {
    const map = new Map();
    (plan?.items || []).forEach((item) => {
      if (!map.has(item.rowKey)) map.set(item.rowKey, []);
      map.get(item.rowKey).push(item);
    });
    return map;
  }, [plan]);
  const unplacedByRow = useMemo(() => {
    const map = new Map();
    (plan?.unplaced || []).forEach((item) => {
      if (!map.has(item.rowKey)) map.set(item.rowKey, []);
      map.get(item.rowKey).push(item);
    });
    return map;
  }, [plan]);

  const toCreate = (plan?.items || []).filter((item) => !excluded.has(item.key));
  const total = plan?.reconciliation?.total || 0;
  const unticked = (plan?.items.length || 0) - toCreate.length;
  const leftOut = Math.max(0, total - toCreate.length);
  // The approval is for these numbers only: any change asks again
  const partialKey = JSON.stringify([plan?.reconciliation, toCreate.map((item) => item.key)]);
  const needsApproval = toCreate.length > 0 && leftOut > 0;
  const partialApproved = approvedPartial === partialKey;
  const monthTitle = format(keyToDate(`${month}-01`), "MMMM yyyy");
  const busy = Boolean(progress) || previewQuery.isFetching || decision.isPending;

  const decide = async (body, done) => {
    try {
      await decision.mutateAsync({ month, ...body });
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(error, "Could not save that."));
    }
  };
  const setNotNeeded = (row, notNeeded) =>
    decide(
      { action: "not-needed", rowKey: row.rowKey, notNeeded },
      notNeeded ? `${row.label} marked not needed in ${monthTitle}` : `${row.label} is back in ${monthTitle}`
    );

  const changeRow = (rowKey, change) => {
    setErrors([]);
    setOverrides((prev) => ({ ...prev, [rowKey]: { ...prev[rowKey], ...change } }));
  };
  const toggleItem = (key) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const toggleRowItems = (items, tick) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      items.forEach((item) => (tick ? next.delete(item.key) : next.add(item.key)));
      return next;
    });

  // One client at a time, so a problem stops before the next client is touched
  const handleCreate = async () => {
    if (!toCreate.length || (needsApproval && !partialApproved)) return;
    setErrors([]);
    setResult(null);
    const groups = [];
    toCreate.forEach((item) => {
      let group = groups.find((g) => g.projectId === item.projectId);
      if (!group) {
        group = { projectId: item.projectId, projectName: item.projectName, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    });
    const batches = groups.flatMap((g) =>
      Array.from({ length: Math.ceil(g.items.length / BATCH) }, (_, i) => ({
        projectName: g.projectName,
        items: g.items.slice(i * BATCH, (i + 1) * BATCH),
        // A client split over several calls is never complete in one of them
        confirmPartial: needsApproval || g.items.length > BATCH,
      }))
    );

    let created = 0;
    let failed = [];
    for (const [index, batch] of batches.entries()) {
      setProgress({ label: batch.projectName, step: index + 1, steps: batches.length, created });
      try {
        const data = await applyMutation.mutateAsync({
          month,
          items: batch.items,
          confirmPartial: batch.confirmPartial,
        });
        created += data.created?.length || 0;
        if (data.failed?.length) {
          failed = data.failed;
          break;
        }
      } catch (error) {
        const body = errorBody(error);
        setErrors(
          body?.errors?.length ? body.errors.map((e) => e.message) : [errorMessage(error, "Could not create the tasks.")]
        );
        break;
      }
    }
    setProgress(null);
    setExcluded(new Set());
    setResult({ created, failed });
    if (created) toast.success(`${plural(created, "task")} created for ${monthTitle}`);
    if (failed.length) toast.error(`Stopped: ${failed[0].title} could not be created`);
    previewQuery.refetch();
  };

  let body;
  if (previewQuery.isLoading) {
    body = (
      <div className="space-y-3" data-testid="plan-loading">
        <p className="text-sm text-gray-500">Working out the month…</p>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />
        ))}
      </div>
    );
  } else if (previewQuery.isError) {
    body = (
      <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700" data-testid="plan-error">
        <p className="font-semibold">{errorMessage(previewQuery.error, "Could not plan this month.")}</p>
        <button
          type="button"
          onClick={() => previewQuery.refetch()}
          className="mt-2 flex items-center gap-1 text-xs font-semibold text-red-700 underline"
        >
          <FiRefreshCw /> Try again
        </button>
      </div>
    );
  } else if (plan) {
    const summary = plan.summary;
    const history = historyQuery.data?.plans || [];
    body = (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="plan-summary">
          {[
            ["Planned", `${summary.planned} of ${total}`, "plan-stat-planned"],
            ["Not planned", total - summary.planned, "plan-stat-unplaced"],
            ["Work added", formatDuration(summary.minutes), "plan-stat-minutes"],
            ["Days past 80%", `${summary.load.past80Before} already, ${summary.load.past80Added} new`, "plan-stat-full"],
          ].map(([label, value, testId]) => (
            <div key={label} className="rounded-xl border border-gray-100 bg-white px-3 py-2" data-testid={testId}>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
              <p className="mt-0.5 text-sm font-bold text-gray-800">{value}</p>
            </div>
          ))}
        </div>

        <PlanReconciliation reconciliation={plan.reconciliation} unticked={unticked} excluded={plan.quota.excluded} />

        {result && (
          <div
            className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-800"
            data-testid="plan-result"
          >
            <FiCheckCircle className="mt-0.5 shrink-0 text-lg text-emerald-600" />
            <p>
              {plural(result.created, "task")} created. Each person has been told about their stages, and the
              client&apos;s quota went down.
              {result.failed.length ? ` Stopped at ${result.failed[0].title}: ${result.failed[0].message}` : ""}
            </p>
          </div>
        )}

        {errors.length > 0 && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-3 text-xs text-red-700" data-testid="plan-errors">
            <p className="mb-1 font-semibold">Nothing was created for this client. Things changed since the plan:</p>
            <ul className="list-disc space-y-0.5 pl-4">
              {errors.slice(0, 8).map((message, i) => (
                <li key={i}>{message}</li>
              ))}
              {errors.length > 8 && <li>and {errors.length - 8} more</li>}
            </ul>
            <p className="mt-1">The plan below is fresh: check it and create again.</p>
          </div>
        )}

        <Section
          title="Clients"
          hint="What is left of each client's quota this month"
          testId="plan-rows"
          right={previewQuery.isFetching ? <span className="text-[11px] text-gray-400">Updating…</span> : null}
        >
          {activeRows.length === 0 ? (
            <p className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-4 text-center text-sm text-gray-500" data-testid="plan-empty">
              {notNeededRows.length
                ? `Nothing left to plan for ${monthTitle}.`
                : `Every client's quota for ${monthTitle} already has its tasks.`}
            </p>
          ) : (
            <div className="space-y-2">
              {activeRows.map((row) => (
                <RowCard
                  key={row.rowKey}
                  row={row}
                  items={itemsByRow.get(row.rowKey) || []}
                  unplaced={unplacedByRow.get(row.rowKey) || []}
                  flows={plan.flows || []}
                  excluded={excluded}
                  onToggleItem={toggleItem}
                  onToggleRow={toggleRowItems}
                  onChange={(change) => changeRow(row.rowKey, change)}
                  countDraft={countDrafts[row.rowKey]}
                  onCountDraft={(value) => setCountDrafts((prev) => ({ ...prev, [row.rowKey]: value }))}
                  onUseTask={(task) =>
                    decide(
                      { action: "use-existing", rowKey: row.rowKey, taskId: task.taskId },
                      `${task.title} now counts in the package`
                    )
                  }
                  onNotNeeded={() => setNotNeeded(row, true)}
                  deciding={busy}
                />
              ))}
            </div>
          )}
        </Section>

        {notNeededRows.length > 0 && (
          <Section title="Not needed this month" hint="The package itself is unchanged" testId="plan-not-needed-list">
            <div className="space-y-1">
              {notNeededRows.map((row) => (
                <div
                  key={row.rowKey}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-100 bg-white px-3 py-2 text-xs text-gray-600"
                >
                  <span className="min-w-0 flex-1">
                    <b className="text-gray-800">
                      {row.projectName} · {row.label}
                    </b>{" "}
                    ({row.quotaLeft} left){row.notNeeded.byName ? ` · marked by ${row.notNeeded.byName}` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotNeeded(row, false)}
                    disabled={busy}
                    className="font-semibold text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                    data-testid="plan-needed-again"
                  >
                    Put back
                  </button>
                </div>
              ))}
            </div>
          </Section>
        )}

        <ExcludedClients excluded={plan.excluded} />

        <Section
          title="Team load with this plan"
          hint="Hours per day. Ringed days get new work; amber is above 80% of the day, red past their hours. A dot means it was already above 80% before this plan."
          testId="plan-load"
        >
          {plan.people.length > 0 && (
            <p className="mb-2 text-xs text-gray-600" data-testid="plan-team-hours">
              <b>{formatDuration(summary.load.before)}</b> already booked, <b>{formatDuration(summary.load.after - summary.load.before)}</b>{" "}
              added by this plan, <b>{formatDuration(summary.load.capacity)}</b> available.
              {summary.load.overBefore
                ? ` ${plural(summary.load.overBefore, "day")} already past someone's working hours before this plan; Rebalance on the calendar can fix those.`
                : ""}
            </p>
          )}
          <PlanGrid people={plan.people} />
        </Section>

        {history.length > 0 && (
          <Section title="Created earlier for this month" testId="plan-history">
            <div className="space-y-1">
              {history.map((record) => (
                <p key={record._id} className="flex items-start gap-1.5 text-[11px] text-gray-500">
                  <FiCheckCircle className="mt-0.5 shrink-0 text-green-500" />
                  <span>
                    {record.createdByName || "Someone"} created {plural(record.tasks.length, "task")} on{" "}
                    {new Date(record.createdAt).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    : {[...new Set(record.tasks.map((t) => t.projectName))].join(", ")}
                    {record.leftOut ? ` (${plural(record.leftOut, "piece")} left without a task)` : ""}
                  </span>
                </p>
              ))}
            </div>
          </Section>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[81] flex items-center justify-center bg-slate-900/40 p-2 backdrop-blur-sm sm:p-4">
      <div
        className="flex max-h-[95vh] w-full max-w-6xl flex-col rounded-3xl bg-gray-50 shadow-2xl"
        data-testid="month-planner"
        role="dialog"
        aria-label={`Plan ${monthTitle}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 bg-white px-5 py-4 rounded-t-3xl">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
              <FiCalendar className="text-indigo-500" /> Plan {monthTitle}
            </h2>
            <p className="mt-0.5 max-w-3xl text-xs text-gray-500">
              Spreads each client&apos;s remaining work over the month. Every stage goes to someone on the client&apos;s
              team who has room that day, within 80% of their working hours where possible. Nothing is created until you
              press Create.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(progress)}
            className="rounded-xl bg-gray-50 p-2 text-gray-400 hover:text-gray-600 disabled:opacity-40"
            aria-label="Close"
          >
            <IoClose size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{body}</div>

        {needsApproval && !progress && (
          <PartialApproval
            creating={toCreate.length}
            total={total}
            monthTitle={monthTitle}
            checked={partialApproved}
            disabled={busy}
            onChange={(checked) => setApprovedPartial(checked ? partialKey : null)}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-white px-5 py-3 rounded-b-3xl">
          <p className="text-[11px] text-gray-500" data-testid="plan-progress">
            {progress
              ? `Creating ${progress.label} (${progress.step} of ${progress.steps})… ${progress.created} done`
              : "Tasks are made like ones added by hand: flow stages, quota and notifications. Change any of them later as usual."}
          </p>
          <button
            type="button"
            onClick={handleCreate}
            disabled={busy || !toCreate.length || (needsApproval && !partialApproved)}
            className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="plan-create"
          >
            {progress ? "Creating…" : toCreate.length ? `Create ${plural(toCreate.length, "task")} for ${monthTitle}` : "Nothing to create"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MonthPlannerPanel;
