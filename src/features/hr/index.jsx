import React, { useMemo } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { HrContext } from "./context";
import { useHrMeta } from "./hooks/useHr";
import { ErrorState, Spinner } from "../accounts/components/ui";
import Hiring from "./pages/Hiring";
import Jobs from "./pages/Jobs";
import CandidateDetail from "./pages/CandidateDetail";
import Interviews from "./pages/Interviews";
import Interns from "./pages/Interns";
import Exits from "./pages/Exits";
import Report from "./pages/Report";
import Policies from "./pages/Policies";
import Lifecycle from "./lifecycle/Lifecycle";
import LifecyclePerson from "./lifecycle/LifecyclePerson";

const HR = () => {
  const { data, isLoading, isError, error, refetch } = useHrMeta();
  const { pathname } = useLocation();

  const value = useMemo(() => ({ permissions: data?.permissions || {}, meta: data || null }), [data]);

  if (isLoading) return <Spinner />;
  if (isError || !data) {
    return (
      <section className="rounded-2xl bg-white h-full">
        <ErrorState error={error?.message ? error : "You do not have access to HR."} onRetry={refetch} />
      </section>
    );
  }

  const p = value.permissions;
  const tabs = [
    { to: "/hr/hiring", label: "Hiring", show: p.view },
    { to: "/hr/interviews", label: "Interviews", show: p.view },
    { to: "/hr/jobs", label: "Jobs", show: p.view },
    { to: "/hr/lifecycle", label: "Employee Lifecycle", show: p.view },
    { to: "/hr/interns", label: "Interns", show: p.view },
    { to: "/hr/exits", label: "Exits", show: p.view },
    { to: "/hr/policies", label: "Policies", show: p.view },
    { to: "/hr/report", label: "Report", show: p.view },
  ].filter((t) => t.show);
  const home = tabs[0]?.to || "/hr/hiring";

  return (
    <HrContext.Provider value={value}>
      <section className="flex flex-col rounded-2xl overflow-hidden h-full bg-white">
        <header className="px-4 md:px-6 pt-4 border-b border-slate-100 shrink-0">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <h1 className="text-base md:text-lg font-bold text-slate-800">HR</h1>
          </div>
          <nav className="flex gap-1 overflow-x-auto hide-scrollbar -mb-px" aria-label="HR sections">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                className={({ isActive }) =>
                  `px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    isActive ? "border-[#3F8CFF] text-[#3F8CFF]" : "border-transparent text-slate-500 hover:text-slate-800"
                  }`
                }
              >
                {t.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#FAFCFE]" key={pathname.split("/")[2] || "home"}>
          <Routes>
            <Route index element={<Navigate to={home} replace />} />
            {p.view && <Route path="hiring" element={<Hiring />} />}
            {p.view && <Route path="candidates/:id" element={<CandidateDetail />} />}
            {p.view && <Route path="interviews" element={<Interviews />} />}
            {p.view && <Route path="jobs" element={<Jobs />} />}
            {p.view && <Route path="lifecycle" element={<Lifecycle />} />}
            {p.view && <Route path="lifecycle/:id" element={<LifecyclePerson />} />}
            {p.view && <Route path="interns" element={<Interns />} />}
            {p.view && <Route path="exits" element={<Exits />} />}
            {p.view && <Route path="policies" element={<Policies />} />}
            {p.view && <Route path="report" element={<Report />} />}
            <Route path="*" element={<Navigate to={home} replace />} />
          </Routes>
        </div>
      </section>
    </HrContext.Provider>
  );
};

export default HR;
