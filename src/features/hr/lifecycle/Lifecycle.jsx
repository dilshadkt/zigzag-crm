import React, { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiUsers } from "react-icons/fi";
import { EmptyState, ErrorState, PageHeader, Spinner, StatCard, StatusBadge, Table, inputCls, selectCls } from "../../accounts/components/ui";
import { fmtDay } from "../utils";
import { REVIEW_TYPE_LABELS, STAGE_MAP, useLifecycleList } from "./shared";

const NEEDS = {
  review: { label: "Review due", test: (r) => Boolean(r.review) },
  overdue: { label: "Review overdue", test: (r) => Boolean(r.review?.overdue) },
  outstanding: { label: "Open actions", test: (r) => r.outstanding.total > 0 },
  verify: { label: "Needs HR verification", test: (r) => r.gaps.length > 0 },
};

const unique = (rows, pick) => [...new Set(rows.map(pick).filter(Boolean))].sort((a, b) => a.localeCompare(b));

/** Everyone on the Employees list, with where they are and what is waiting. */
const Lifecycle = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch } = useLifecycleList();
  const filter = Object.fromEntries(params);
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const rows = useMemo(() => data?.rows || [], [data]);
  const shown = useMemo(() => {
    const q = (filter.q || "").trim().toLowerCase();
    return rows.filter(
      (r) =>
        // People who have left are listed only when asked for
        (filter.stage ? r.stage === filter.stage : r.stage !== "exited") &&
        (!q || r.name.toLowerCase().includes(q)) &&
        (!filter.department || r.department === filter.department) &&
        (!filter.position || r.position === filter.position) &&
        (!filter.manager || r.manager?.name === filter.manager) &&
        (!filter.needs || (r.stage !== "exited" && NEEDS[filter.needs]?.test(r))),
    );
  }, [rows, filter.q, filter.stage, filter.department, filter.position, filter.manager, filter.needs]);

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const { summary } = data;

  const card = (label, value, key, val, tone) => (
    <StatCard
      label={label}
      value={value}
      tone={tone}
      onClick={() => {
        const next = new URLSearchParams();
        if (filter[key] !== val) next.set(key, val);
        setParams(next, { replace: true });
      }}
    />
  );

  const select = (key, label, options) => (
    <select className={selectCls} value={filter[key] || ""} onChange={(e) => set(key, e.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <div>
      <PageHeader title="Employee Lifecycle" subtitle="Every staff member: joining, probation, reviews, development and exit." />
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 mb-4">
        {card("Joining", summary.stages.joining, "stage", "joining")}
        {card("Probation", summary.stages.probation, "stage", "probation")}
        {card("Active", summary.stages.active, "stage", "active")}
        {card("Exit in progress", summary.stages.exit, "stage", "exit")}
        {card("Reviews due", summary.reviewsDue, "needs", "review", "warn")}
        {card("Reviews overdue", summary.reviewsOverdue, "needs", "overdue", "bad")}
        {card("Needs verification", summary.needsVerification, "needs", "verify", "warn")}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 mb-4">
        <input className={inputCls} placeholder="Search name" value={filter.q || ""} onChange={(e) => set("q", e.target.value)} />
        {select("stage", "All current staff", Object.entries(STAGE_MAP).map(([k, v]) => [k, v.label]))}
        {select("department", "All departments", unique(rows, (r) => r.department).map((x) => [x, x]))}
        {select("position", "All positions", unique(rows, (r) => r.position).map((x) => [x, x]))}
        {select("manager", "All managers", unique(rows, (r) => r.manager?.name).map((x) => [x, x]))}
        {select("needs", "Anything", Object.entries(NEEDS).map(([k, v]) => [k, v.label]))}
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={FiUsers} title="Nobody matches" />
      ) : (
        <div className="bg-white border border-slate-100 rounded-2xl">
          <Table
            rows={shown}
            onRowClick={(r) => navigate(`/hr/lifecycle/${r._id}`)}
            columns={[
              {
                key: "name",
                title: "Employee",
                render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-800">{r.name}</p>
                    <p className="text-[11px] text-slate-400">{[r.position, r.department].filter(Boolean).join(" · ")}</p>
                  </div>
                ),
              },
              { key: "stage", title: "Stage", render: (r) => <StatusBadge status={r.stage} map={STAGE_MAP} /> },
              { key: "joined", title: "Joined", render: (r) => (r.joiningDate ? fmtDay(r.joiningDate) : "Missing") },
              { key: "manager", title: "Manager", render: (r) => r.manager?.name || "—" },
              {
                key: "review",
                title: "Next review",
                render: (r) =>
                  r.review ? (
                    <div>
                      <p className={r.review.overdue ? "text-red-600 font-semibold" : ""}>{fmtDay(r.review.date)}</p>
                      <p className="text-[11px] text-slate-400">
                        {REVIEW_TYPE_LABELS[r.review.type]}
                        {r.review.scheduled ? "" : " (not booked)"}
                      </p>
                    </div>
                  ) : (
                    "—"
                  ),
              },
              {
                key: "open",
                title: "Outstanding",
                render: (r) => (
                  <div className="text-xs">
                    <p>
                      {r.outstanding.total || "—"}
                      {r.outstanding.overdue > 0 && <span className="text-red-600 font-semibold"> ({r.outstanding.overdue} overdue)</span>}
                    </p>
                    {r.gaps.length > 0 && <p className="text-amber-600" title={r.gaps.join(", ")}>Needs HR verification</p>}
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
};

export default Lifecycle;
