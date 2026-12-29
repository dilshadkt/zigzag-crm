// Links from a dashboard number to the matching list on the Leads page. Both sides live here so
// the list opens with exactly the scope and the metric that produced the number.

const EMPTY_RANGE = { startDate: "", endDate: "", preset: "" };

// Used once when the page opens, then dropped from the URL. Project, campaign and branch stay in it.
const ONE_TIME_PARAMS = [
  "from", "action", "created", "scheduled", "minScore", "scoreCategory", "statusCategory",
  "followUpCount", "owner", "status", "startDate", "endDate", "filterField", "filterValue",
];

const isSet = (value) => value !== undefined && value !== null && value !== "" && value !== "all";

/**
 * @param scope  the dashboard's filters: { project, campaign, branch, startDate, endDate } (dates yyyy-MM-dd)
 * @param metric what was clicked, e.g. { scoreCategory: "hot" }; wins over the scope
 */
export const buildLeadsLink = (scope = {}, metric = {}) => {
  const params = new URLSearchParams({ from: "dashboard" });
  Object.entries({ ...scope, ...metric }).forEach(([key, value]) => {
    if (isSet(value)) params.set(key, value);
  });
  return `/leads?${params.toString()}`;
};

/** The filters a link asks for, or null when the page was opened without any (saved filters apply then). */
export const readDrillDown = (search) => {
  const params = new URLSearchParams(search);
  if (!ONE_TIME_PARAMS.some((key) => params.get(key))) return null;
  const get = (key) => params.get(key) || "";

  const filters = {};
  if (get("scheduled") === "today") filters.scheduled = { operator: "today", value: "today" };
  if (get("created") === "today") filters.createdAt = { operator: "today", value: "today" };
  if (get("minScore")) filters.score = { operator: "greaterThan", value: get("minScore") };
  // 30 and below, the dashboard's own rule for a weak lead
  if (get("action") === "weak") filters.score = { operator: "between", value: "0,30" };
  if (get("owner")) filters.owner = { operator: "equals", value: get("owner") };
  if (get("filterField") && get("filterValue")) {
    filters[get("filterField")] = { operator: "equals", value: get("filterValue") };
  }

  const hasRange = get("startDate") && get("endDate");
  const action = get("action") === "followup" ? "followup" : null;
  return {
    filters,
    action,
    statusId: get("status") || null,
    scoreCategory: get("scoreCategory"),
    statusCategory: get("statusCategory"),
    followUpCount: get("followUpCount"),
    dateRange: hasRange
      ? { startDate: get("startDate"), endDate: get("endDate"), preset: "custom" }
      : EMPTY_RANGE,
    // Only a scope (Total Leads, Browse All): the page keeps its summary cards
    hasMetric: Boolean(
      Object.keys(filters).length || action || get("status") || get("scoreCategory") ||
      get("statusCategory") || get("followUpCount")
    ),
  };
};

export const withoutOneTimeParams = (searchParams) => {
  const next = new URLSearchParams(searchParams);
  ONE_TIME_PARAMS.forEach((key) => next.delete(key));
  return next;
};
