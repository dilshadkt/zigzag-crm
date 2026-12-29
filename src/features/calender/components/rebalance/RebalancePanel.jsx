import { useEffect, useState } from "react";
import { IoClose } from "react-icons/io5";
import { FiAlertTriangle, FiCheckCircle, FiRefreshCw, FiShuffle } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  rebalancePreviewKey,
  useApplyRebalance,
  useRebalanceHistory,
  useRebalancePreview,
  useUndoRebalance,
} from "../../api";
import LoadTimeline from "./LoadTimeline";
import ChangeList from "./ChangeList";
import RebalanceHistory from "./RebalanceHistory";
import RiskCheck from "./RiskCheck";
import PlanScope, { PLAN_SCOPE } from "./PlanScope";
import { dayLabel, errorBody, errorMessage, limitsOf, plural } from "./helpers";
import { formatDuration } from "../../../../utils/workHours";

const Stat = ({ label, before, after, testId }) => {
  const better = after < before;
  return (
    <div className="rounded-xl border border-gray-100 bg-white px-3 py-2" data-testid={testId}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-gray-800">
        {before === undefined ? (
          after
        ) : (
          <>
            <span className={before > 0 ? "text-red-600" : "text-gray-500"}>{before}</span>
            <span className="mx-1 text-gray-300">→</span>
            <span className={after > 0 ? "text-amber-600" : better || before === 0 ? "text-emerald-600" : ""}>
              {after}
            </span>
          </>
        )}
      </p>
    </div>
  );
};

const Section = ({ title, hint, children, testId }) => (
  <section data-testid={testId}>
    <div className="mb-2 flex items-baseline gap-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">{title}</h3>
      {hint && <span className="text-[11px] text-gray-400">{hint}</span>}
    </div>
    {children}
  </section>
);

const stuckText = ({ notToDo, noFreeDay, otherProjects }) =>
  [
    notToDo ? `${plural(notToDo, "task")} already started, on hold or in rework (not moved automatically)` : null,
    noFreeDay ? `${plural(noFreeDay, "task")} with no free day before ${noFreeDay === 1 ? "its" : "their"} deadline` : null,
    otherProjects ? `${plural(otherProjects, "task")} in other projects (not moved)` : null,
  ]
    .filter(Boolean)
    .join("; ");

/**
 * Suggests a smoother schedule for one employee from today on and applies it
 * once an admin approves. Nothing changes before "Apply". Main task deadlines
 * stay where they are unless the admin allows changes, and then needs a tick.
 * `projects` is the calendar's project filter: with scope "selected" only their
 * work may move. Without a filter the plan covers all projects.
 */
const RebalancePanel = ({ userId, name, projects = [], scope = PLAN_SCOPE.selected, onScopeChange, onClose }) => {
  const queryClient = useQueryClient();
  const [allowExtension, setAllowExtension] = useState(false);
  const [confirmDeadlines, setConfirmDeadlines] = useState(false);
  const [confirmRisks, setConfirmRisks] = useState(false);
  const [applied, setApplied] = useState(null);
  const [undoingId, setUndoingId] = useState(null);

  const projectIds = scope === PLAN_SCOPE.selected ? projects.map((p) => p._id) : [];
  const previewQuery = useRebalancePreview({ userId, allowExtension, projectIds, enabled: !applied });
  const historyQuery = useRebalanceHistory({ userId });
  const applyMutation = useApplyRebalance();
  const undoMutation = useUndoRebalance();

  const preview = previewQuery.data;
  const plan = preview?.plan;
  const planKey = preview?.planKey;

  // A new suggestion needs a new approval for its deadlines and risks.
  useEffect(() => {
    setConfirmDeadlines(false);
    setConfirmRisks(false);
  }, [planKey]);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const targetName = plan?.target?.name || name || "Employee";
  const targetBefore = plan?.before?.find((p) => p.userId === userId);
  const { limit, comfort } = limitsOf(targetBefore);
  const changes = plan?.changes || [];
  const deadlineChanges = plan?.deadlineChanges || [];
  const unresolved = plan?.unresolved || [];
  const needsDeadlineOk = deadlineChanges.length > 0 && !confirmDeadlines;
  const needsRiskOk = (plan?.risks || []).some((risk) => risk.needsConfirm) && !confirmRisks;
  const blockedReason = needsRiskOk
    ? "Check the risks first"
    : needsDeadlineOk
      ? "Approve the deadline changes first"
      : undefined;
  const summary = plan?.summary;

  const handleApply = () => {
    if (!plan || !changes.length) return;
    applyMutation.mutate(
      {
        userId,
        from: preview.window.from,
        to: preview.window.to,
        allowExtension,
        projectIds,
        planKey,
        confirmDeadlineChanges: confirmDeadlines,
        confirmRisks,
      },
      {
        onSuccess: (data) => {
          setApplied(data.rebalance);
          toast.success(`${targetName}'s schedule rebalanced: ${plural(data.rebalance.changes.length, "task")} moved`);
        },
        onError: (error) => {
          const body = errorBody(error);
          if (body?.code === "PLAN_CHANGED" && body.preview) {
            // Show the fresh suggestion in place of the stale one.
            queryClient.setQueryData(rebalancePreviewKey({ userId, allowExtension, projectIds }), {
              success: true,
              ...body.preview,
            });
            toast.error(body.message || "The schedule changed. Review the updated suggestion.");
            return;
          }
          if (body?.code === "RISK_CONFIRMATION_REQUIRED") {
            setConfirmRisks(false);
            toast.error(body.message || "Check the risks before applying.");
            return;
          }
          toast.error(errorMessage(error, "Could not apply the rebalance. Please try again."));
        },
      }
    );
  };

  const handleUndo = (id, done) => {
    setUndoingId(id);
    undoMutation.mutate(id, {
      onSuccess: (data) => {
        const skipped = data.rebalance?.undoSkipped?.length || 0;
        if (skipped) toast(`Undone, except ${plural(skipped, "item")} that changed since (see the list)`);
        else toast.success("Rebalance undone: everything is back on its earlier date");
        if (applied?._id === id) setApplied(null);
        done?.();
      },
      onError: (error) => toast.error(errorMessage(error, "Could not undo. Please try again.")),
      onSettled: () => setUndoingId(null),
    });
  };

  const history = historyQuery.data?.rebalances || [];

  let body;
  if (applied) {
    body = (
      <div className="space-y-5" data-testid="rebalance-applied">
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
          <FiCheckCircle className="mt-0.5 text-xl text-emerald-600" />
          <div className="text-sm text-emerald-800">
            <p className="font-bold">Applied</p>
            <p className="mt-0.5">
              {plural(applied.changes.length, "task")} moved
              {applied.deadlineChanges.length ? ` and ${plural(applied.deadlineChanges.length, "deadline")} changed` : ""}.
              Everyone whose work moved has been notified. Each move is in the task&apos;s date history as an admin
              decision, with no penalty for anyone.
            </p>
          </div>
        </div>
        <Section title="Recent rebalances" hint="Undo puts tasks back if nobody has changed them since">
          <RebalanceHistory items={history} onUndo={handleUndo} undoingId={undoingId} />
        </Section>
      </div>
    );
  } else if (previewQuery.isLoading) {
    body = (
      <div className="space-y-3" data-testid="rebalance-loading">
        <p className="text-sm text-gray-500">Working out a smoother schedule…</p>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />
        ))}
      </div>
    );
  } else if (previewQuery.isError) {
    body = (
      <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700" data-testid="rebalance-error">
        <p className="font-semibold">{errorMessage(previewQuery.error, "Could not work out a plan.")}</p>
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
    body = (
      <div className="space-y-6">
        <RiskCheck plan={plan} targetName={targetName} confirmed={confirmRisks} onConfirm={setConfirmRisks} />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="rebalance-summary">
          <Stat label="Days over the limit" before={summary.overDaysBefore} after={summary.overDaysAfter} testId="stat-over" />
          <Stat label="Days near the limit" before={summary.busyDaysBefore} after={summary.busyDaysAfter} testId="stat-busy" />
          <Stat
            label="Tasks moved"
            after={`${summary.moves}${summary.pushes ? ` + ${summary.pushes} next stage${summary.pushes === 1 ? "" : "s"}` : ""}${
              summary.broughtForward ? ` (${summary.broughtForward} sooner)` : ""
            }`}
            testId="stat-moves"
          />
          <Stat
            label="Others affected"
            after={summary.otherPeopleAffected ? plural(summary.otherPeopleAffected, "person", "people") : "Nobody"}
            testId="stat-others"
          />
        </div>

        <Section title="Day by day" hint="ringed days change · hours of work each day">
          <LoadTimeline before={plan.before} after={plan.after} targetUserId={userId} />
        </Section>

        {!allowExtension && (
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <span>Planned without moving any main task deadline.</span>
            <button
              type="button"
              data-testid="allow-deadline-changes"
              onClick={() => setAllowExtension(true)}
              className="ml-auto font-semibold text-indigo-600 hover:underline"
            >
              Allow deadline changes
            </button>
          </div>
        )}

        {deadlineChanges.length > 0 && (
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4" data-testid="rebalance-deadlines">
            <div className="flex items-start gap-3">
              <FiAlertTriangle className="mt-0.5 flex-shrink-0 text-lg text-rose-600" />
              <div className="flex-1 text-xs text-rose-800">
                <p className="text-sm font-bold">Main task deadlines move</p>
                <p className="mt-0.5">
                  Some days cannot get under the limit without it. Tasks marked &quot;Needs the deadline change&quot;
                  depend on this.
                </p>
                <ul className="mt-2 space-y-1">
                  {deadlineChanges.map((deadline) => (
                    <li key={deadline.taskId}>
                      <span className="font-semibold">{deadline.title}</span>: {dayLabel(deadline.fromDate)} →{" "}
                      <span className="font-bold">{dayLabel(deadline.toDate)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      data-testid="confirm-deadlines"
                      checked={confirmDeadlines}
                      onChange={(event) => setConfirmDeadlines(event.target.checked)}
                      className="rounded border-rose-300"
                    />
                    I approve moving {deadlineChanges.length === 1 ? "this deadline" : "these deadlines"}
                  </label>
                  <button
                    type="button"
                    data-testid="plan-without-deadlines"
                    onClick={() => setAllowExtension(false)}
                    className="font-semibold text-rose-700 underline-offset-2 hover:underline"
                  >
                    Plan without moving deadlines instead
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {unresolved.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900" data-testid="rebalance-unresolved">
            <p className="text-sm font-bold">Still over the limit after this plan</p>
            <ul className="mt-2 space-y-1">
              {unresolved.map((day) => (
                <li key={day.date}>
                  <span className="font-semibold">{dayLabel(day.date)}</span>: {formatDuration(day.load)} of{" "}
                  {formatDuration(day.capacity)}
                  {stuckText(day.stuck) ? ` · ${stuckText(day.stuck)}` : ""}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-amber-800">
              Move or reassign these by hand{allowExtension ? "" : ", or allow deadline changes"}.
            </p>
          </div>
        )}

        {changes.length > 0 ? (
          <Section
            title="Suggested changes"
            hint="work with the most spare time before its deadline moves later; tight work keeps its day or is done sooner"
          >
            <ChangeList
              changes={changes}
              before={plan.before}
              after={plan.after}
              targetUserId={userId}
              targetName={targetName}
            />
          </Section>
        ) : (
          !unresolved.length && (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4" data-testid="rebalance-nothing">
              <FiCheckCircle className="mt-0.5 text-xl text-emerald-600" />
              <p className="text-sm text-emerald-800">
                {plan.scope?.allProjects === false
                  ? `Nothing to move in the selected projects from ${dayLabel(preview.window.from)} to ${dayLabel(preview.window.to)}: no day is over the limit.`
                  : `Nothing to rebalance: every day from ${dayLabel(preview.window.from)} to ${dayLabel(preview.window.to)} is within ${targetName}'s comfortable load.`}
              </p>
            </div>
          )
        )}

        {history.length > 0 && (
          <Section title="Recent rebalances">
            <RebalanceHistory items={history} onUndo={handleUndo} undoingId={undoingId} />
          </Section>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="fixed right-0 top-0 z-[81] flex h-full w-full max-w-4xl flex-col bg-gray-50 shadow-2xl"
        data-testid="rebalance-panel"
        role="dialog"
        aria-label={`Rebalance ${targetName}'s schedule`}
      >
        <div className="relative flex-shrink-0 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600" />
          <div className="relative flex items-start justify-between p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                <FiShuffle className="text-xl text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold leading-tight text-white">Rebalance {targetName}&apos;s schedule</h2>
                <p className="mt-0.5 text-xs text-white/80">
                  {preview?.window
                    ? `${dayLabel(preview.window.from)} to ${dayLabel(preview.window.to)}`
                    : "From today, the next 30 days"}
                  {limit
                    ? ` · ${formatDuration(limit)} a day, comfortable up to ${formatDuration(comfort)}`
                    : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white hover:bg-white/30"
            >
              <IoClose className="text-lg" />
            </button>
          </div>
        </div>

        {!applied && (
          <div className="flex-shrink-0 border-b border-gray-200 bg-white px-5 py-2.5">
            <PlanScope
              projects={projects}
              scope={scope}
              onScopeChange={onScopeChange}
              plan={plan}
              targetName={targetName}
              disabled={applyMutation.isPending}
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">{body}</div>

        <div className="flex flex-shrink-0 items-center gap-3 border-t border-gray-200 bg-white px-5 py-3">
          <p className="flex-1 text-[11px] text-gray-500">
            {applied
              ? "Done. You can undo from the list above."
              : "Nothing changes until you apply. Moves are recorded as an admin decision: nobody is penalised."}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
          >
            {applied ? "Close" : "Cancel"}
          </button>
          {!applied && (
            <button
              type="button"
              data-testid="rebalance-apply"
              onClick={handleApply}
              disabled={
                !changes.length || needsDeadlineOk || needsRiskOk || applyMutation.isPending || previewQuery.isFetching
              }
              title={blockedReason}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {applyMutation.isPending
                ? "Applying…"
                : changes.length
                  ? plan?.verdict === "partial"
                    ? `Apply partial fix (${plural(changes.length, "change")})`
                    : `Apply ${plural(changes.length, "change")}`
                  : "Nothing to apply"}
            </button>
          )}
        </div>
      </div>
    </>
  );
};

export default RebalancePanel;
