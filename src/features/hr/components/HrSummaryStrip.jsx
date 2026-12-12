import React from "react";
import { Link } from "react-router-dom";
import { FiAward, FiBriefcase, FiCalendar, FiClipboard, FiLogOut, FiUsers } from "react-icons/fi";
import { useHrSummary } from "../hooks/useHr";
import { usePermissions } from "../../../hooks/usePermissions";

const Tile = ({ to, icon: Icon, label, value, sub, tone }) => (
  <Link
    to={to}
    className="flex items-center gap-3 rounded-xl border border-slate-200/60 bg-white p-3 transition hover:border-[#3F8CFF]/40 hover:shadow-sm"
  >
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone || "bg-blue-50 text-[#3F8CFF]"}`}>
      <Icon className="h-4 w-4" />
    </span>
    <span className="min-w-0">
      <span className="block text-lg font-bold leading-tight text-slate-800">{value}</span>
      <span className="block truncate text-[11px] text-slate-500">{label}</span>
      {sub && <span className="block truncate text-[10px] text-slate-400">{sub}</span>}
    </span>
  </Link>
);

/** Hiring, interns and exits at a glance, on the HR dashboard. Only for people with HR access. */
const HrSummaryStrip = () => {
  const { hasPermission } = usePermissions();
  const canView = hasPermission("hr", "view");
  const { data } = useHrSummary(canView);
  if (!canView || !data?.summary) return null;
  const s = data.summary;
  const st = s.stages || {};
  return (
    <section data-testid="hr-summary-strip">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Hiring & people</h3>
        <Link to="/hr/hiring" className="text-[11px] font-semibold text-[#3F8CFF]">
          Open HR
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Tile to="/hr/jobs" icon={FiBriefcase} label="Open jobs" value={s.openJobs} />
        <Tile
          to="/hr/hiring"
          icon={FiUsers}
          label="Candidates in progress"
          value={s.activeCandidates}
          sub={`${st.screening || 0} screening · ${st.interview || 0} interview · ${st.offer || 0} offer`}
        />
        <Tile to="/hr/interviews" icon={FiCalendar} label="Interviews today" value={s.todayInterviews} />
        <Tile
          to="/hr/interviews"
          icon={FiClipboard}
          label="Marks not given"
          value={s.scorecardsOwed}
          sub={s.myScorecardsOwed ? `${s.myScorecardsOwed} by you` : undefined}
          tone={s.scorecardsOwed ? "bg-amber-50 text-amber-600" : undefined}
        />
        <Tile
          to="/hr/interns"
          icon={FiAward}
          label="Internships ending"
          value={s.internsEnding}
          sub="within 7 days or overdue"
          tone={s.internsEnding ? "bg-amber-50 text-amber-600" : undefined}
        />
        <Tile
          to="/hr/exits"
          icon={FiLogOut}
          label="Leaving"
          value={s.onNotice + s.inClearance}
          sub={`${s.onNotice} on notice · ${s.inClearance} in clearance`}
          tone={s.inClearance ? "bg-red-50 text-red-600" : undefined}
        />
      </div>
    </section>
  );
};

export default HrSummaryStrip;
