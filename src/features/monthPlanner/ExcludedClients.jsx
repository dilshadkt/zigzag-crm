import { format } from "date-fns";
import { FiSlash } from "react-icons/fi";
import { keyToDate, plural } from "../calender/components/rebalance/helpers";

const STATUS_TEXT = { paused: "paused", "on-hold": "on hold", completed: "closed" };

const reasonText = (reason) => {
  if (reason?.code === "ended") {
    return `Its end date is ${format(keyToDate(reason.endKey), "d MMM yyyy")}, before this month. Extend it to plan this work.`;
  }
  if (reason?.code === "stopped") {
    return `This client is ${STATUS_TEXT[reason.status] || reason.status}. Make it active to plan this work.`;
  }
  if (reason?.code === "unnamed_work") return "This work has no name in the client's package. Name it to plan it.";
  return "This work cannot be planned.";
};

/** Package work of clients the planner leaves out, one card per client and reason. */
const ExcludedClients = ({ excluded = [] }) => {
  if (!excluded.length) return null;
  const groups = new Map();
  excluded.forEach((item) => {
    const key = `${item.projectId}|${item.reason?.code}`;
    if (!groups.has(key)) groups.set(key, { key, name: item.projectName, reason: item.reason, left: 0, items: [] });
    const group = groups.get(key);
    group.left += item.left;
    group.items.push(item);
  });

  return (
    <section data-testid="plan-excluded">
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">Left out of this plan</h3>
        <span className="text-[11px] text-gray-400">Not part of the numbers above</span>
      </div>
      <div className="space-y-2">
        {[...groups.values()].map((group) => (
          <div
            key={group.key}
            className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm"
            data-testid="plan-excluded-client"
          >
            <p className="flex items-center gap-2 text-sm font-bold text-gray-800">
              <FiSlash className="shrink-0 text-gray-400" />
              <span className="min-w-0 truncate">{group.name}</span>
              <span className="shrink-0 text-[11px] font-semibold text-gray-500">{plural(group.left, "piece")} left</span>
            </p>
            <p className="mt-1 text-[11px] text-gray-500">
              {group.items.map((item) => `${item.label}: ${item.left} of ${item.total}`).join(" · ")}
            </p>
            <p className="mt-1 text-[11px] text-amber-800">{reasonText(group.reason)}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ExcludedClients;
