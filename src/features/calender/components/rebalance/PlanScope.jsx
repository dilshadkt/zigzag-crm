import { FiFolder } from "react-icons/fi";
import { plural } from "./helpers";

export const PLAN_SCOPE = { selected: "selected", all: "all" };

// "SOORYA SOLAR", "A and B", "A, B and 2 more"
export const projectNames = (projects = []) => {
  const names = projects.map((p) => p.name).filter(Boolean);
  if (!names.length || names.length < projects.length) {
    return projects.length === 1 ? "the selected project" : `${projects.length} selected projects`;
  }
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
};

// "HM MOTORS (2), Abaira Abayas (1)"
const changedProjects = (changes) => {
  const counts = new Map();
  changes.forEach((change) => {
    const name = change.projectName || "No project";
    counts.set(name, (counts.get(name) || 0) + 1);
  });
  return [...counts].map(([name, count]) => `${name} (${count})`).join(", ");
};

/**
 * Says whose projects a plan may change and, when the calendar is filtered by
 * project, lets the admin choose: only those projects (the default) or all of
 * them. `plan.scope` is what the server really used.
 */
const PlanScope = ({ projects = [], scope, onScopeChange, plan, targetName, disabled = false }) => {
  const canChoose = projects.length > 0 && Boolean(onScopeChange);
  const limited = plan?.scope ? !plan.scope.allProjects : canChoose && scope === PLAN_SCOPE.selected;
  const label = projectNames(projects.length ? projects : plan?.scope?.projects);
  const changes = plan?.changes || [];

  const option = (value, text) => (
    <button
      type="button"
      data-testid={`plan-scope-${value}`}
      aria-pressed={scope === value}
      disabled={disabled}
      onClick={() => onScopeChange(value)}
      className={`max-w-[260px] truncate rounded-md px-2.5 py-1 font-semibold transition-colors disabled:opacity-50 ${
        scope === value ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"
      }`}
      title={text}
    >
      {text}
    </button>
  );

  return (
    <div
      data-testid="plan-scope"
      data-scope={limited ? PLAN_SCOPE.selected : PLAN_SCOPE.all}
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-600"
    >
      <span className="flex items-center gap-1.5 font-semibold text-gray-700">
        <FiFolder /> Move work in
      </span>
      {canChoose ? (
        <span className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-0.5">
          {option(PLAN_SCOPE.selected, `Only ${label}`)}
          {option(PLAN_SCOPE.all, "All projects")}
        </span>
      ) : (
        <span className="font-semibold text-gray-800">All projects</span>
      )}
      <span className="min-w-[200px] flex-1" data-testid="plan-scope-text">
        {limited
          ? `${targetName}'s other work stays where it is, but still counts toward the daily hours.`
          : canChoose
            ? `This can also move ${targetName}'s work in projects your filter hides.`
            : `This can move ${targetName}'s work in any project.`}
        {changes.length > 0 && (
          <span className="font-semibold text-gray-700" data-testid="plan-scope-changes">
            {" "}
            {plural(changes.length, "task")} would move: {changedProjects(changes)}.
          </span>
        )}
      </span>
    </div>
  );
};

export default PlanScope;
