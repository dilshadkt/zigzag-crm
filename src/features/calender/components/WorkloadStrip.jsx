import { FiAlertTriangle, FiCheckCircle, FiShuffle } from "react-icons/fi";
import { HiSparkles } from "react-icons/hi2";
import { formatDuration } from "../../../utils/workHours";

// Summary above the calendar when it is filtered to one employee: their working
// hours and how many days from today on are over them or above the comfortable 80%.
// Admins get a button that suggests a smoother schedule (onRebalance) and one
// that plays those moves on a small calendar (onPreview). The hours always cover
// every project; projectLabel names the calendar's project filter, if any.
const WorkloadStrip = ({ person, isLoading, onRebalance, onPreview, projectLabel = "" }) => {
  if (isLoading && !person) {
    return (
      <div className="px-4 py-2 border-b border-[#E6EBF5] text-xs text-gray-400">
        Loading workload…
      </div>
    );
  }
  if (!person) return null;

  const { name, limit, comfortLimit, overDays, busyDays, fallbackMinutes } = person;

  return (
    <div
      className="px-4 py-2 border-b border-[#E6EBF5] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
      data-testid="workload-strip"
    >
      <span
        className="font-semibold text-gray-700"
        title={`Each task counts for its estimate. A task with no estimate and no category time counts as ${formatDuration(fallbackMinutes)}.`}
      >
        {name}: {formatDuration(limit)} a day · comfortable up to {formatDuration(comfortLimit)}
      </span>

      {overDays > 0 ? (
        <span className="flex items-center gap-1 font-semibold text-red-600">
          <FiAlertTriangle />
          {overDays} day{overDays === 1 ? "" : "s"} over the limit
        </span>
      ) : (
        <span className="flex items-center gap-1 font-semibold text-emerald-600">
          <FiCheckCircle />
          No day over the limit
        </span>
      )}
      {busyDays > 0 && (
        <span className="font-semibold text-amber-700">
          {busyDays} day{busyDays === 1 ? "" : "s"} near the limit
        </span>
      )}

      {projectLabel && (
        <span
          data-testid="workload-all-projects"
          title={`The calendar shows only ${projectLabel}. The hours on each day count all of ${name}'s work, so they can include tasks you do not see here.`}
          className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700"
        >
          Hours count all projects, not only {projectLabel}
        </span>
      )}

      <span className="ml-auto flex items-center gap-3 text-[11px] text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-red-400" />Over
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" />Near limit
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />OK
        </span>
        <span className="text-gray-400" title="Open work only: finished work leaves the hours and shows as done on the day it was finished">
          Open work left, from today on
        </span>
      </span>

      {onPreview && (
        <button
          type="button"
          data-testid="rebalance-visualise"
          onClick={onPreview}
          title="Watch how Rebalance would move these tasks; nothing changes"
          className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 px-2.5 py-1 text-xs font-semibold text-white shadow-md shadow-fuchsia-500/30 transition hover:brightness-110"
        >
          <HiSparkles className="animate-pulse" /> Visualise
        </button>
      )}

      {onRebalance && (
        <button
          type="button"
          data-testid="rebalance-open"
          onClick={onRebalance}
          title="Suggest a smoother schedule for the next 30 days; nothing changes until you apply it"
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
            overDays > 0 || busyDays > 0
              ? "bg-indigo-600 text-white hover:bg-indigo-700"
              : "border border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <FiShuffle /> Rebalance
        </button>
      )}
    </div>
  );
};

export default WorkloadStrip;
