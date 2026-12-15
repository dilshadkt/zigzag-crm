import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiAlertTriangle, FiCheckCircle, FiEdit3, FiLoader, FiSearch, FiStar } from "react-icons/fi";
import { useSupportReporter } from "./ReporterContext";
import { useSupportList } from "./api";
import { MODULES, STATUS_META, STATUS_ORDER } from "./utils";
import RequestsTable from "./components/RequestsTable";
import RequestDetailDrawer from "./components/RequestDetailDrawer";

const selectClass = "border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none";

const StatCard = ({ icon: Icon, label, value, tone, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors min-w-[150px] flex-1 ${
      active ? "border-blue-200 bg-blue-50/60" : "border-slate-100 bg-white hover:border-slate-200"
    }`}
  >
    <span className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${tone}`}>
      <Icon className="w-4 h-4" />
    </span>
    <span>
      <span className="block text-lg font-bold text-slate-800 leading-tight">{value ?? "–"}</span>
      <span className="block text-[11px] font-medium text-slate-500">{label}</span>
    </span>
  </button>
);

/**
 * Support: every bug report and feature request about the CRM, open and
 * closed, with the buttons to raise a new one. Opened from the sidebar.
 */
const Support = () => {
  const [params, setParams] = useSearchParams();
  const reporter = useSupportReporter();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [area, setArea] = useState("");
  const [sort, setSort] = useState("new");
  const [mine, setMine] = useState(false);

  const query = useMemo(
    () => ({ search: search.trim(), type, status, module: area, sort, mine: mine ? "1" : "" }),
    [search, type, status, area, sort, mine]
  );
  const { data, isLoading, isFetching } = useSupportList(query);
  const requests = data?.requests || [];
  const summary = data?.summary || {};
  const selectedId = params.get("id");

  const openRequest = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("id", id);
    else next.delete("id");
    setParams(next, { replace: !id });
  };

  const quickFilter = (next) => {
    setType(next.type ?? "");
    setStatus(next.status ?? "");
  };

  const report = (kind) => reporter?.openComposer(kind);

  return (
    <section className="flex flex-col rounded-2xl overflow-hidden h-full bg-white select-none">
      <div className="p-4 md:p-5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base md:text-lg font-bold text-slate-800 flex items-center gap-2">
            Support
            {isFetching && !isLoading && <FiLoader className="w-3.5 h-3.5 animate-spin text-slate-300" />}
          </h2>
          <p className="text-xs text-slate-500 hidden md:block mt-0.5">
            Report CRM bugs and ask for new features. Vote on what matters to you and follow it until it's done.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {reporter?.hasDraft && (
            <button
              type="button"
              onClick={() => report()}
              className="hidden sm:flex items-center gap-2 h-10 px-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-sm font-semibold hover:bg-amber-100"
            >
              <FiEdit3 className="w-4 h-4" /> Continue draft
            </button>
          )}
          <button
            type="button"
            onClick={() => report("feature")}
            className="flex items-center justify-center gap-2 h-9 w-9 md:w-auto md:h-10 md:px-3.5 rounded-xl border border-violet-200 bg-violet-50 text-violet-600 text-sm font-semibold hover:bg-violet-100"
            title="Request a feature"
          >
            <FiStar className="w-4 h-4" />
            <span className="hidden md:inline">Request a feature</span>
          </button>
          <button
            type="button"
            onClick={() => report("bug")}
            className="flex items-center justify-center gap-2 h-9 w-9 md:w-auto md:h-10 md:px-3.5 rounded-xl bg-[#3F8CFF] text-white text-sm font-semibold hover:bg-blue-600 transition-colors"
            title="Report a bug"
          >
            <FiAlertTriangle className="w-4 h-4" />
            <span className="hidden md:inline">Report a bug</span>
          </button>
        </div>
      </div>

      <div className="px-4 md:px-5 pt-3 flex gap-2 overflow-x-auto hide-scrollbar">
        <StatCard
          icon={FiAlertTriangle}
          label="Open bugs"
          value={summary.openBugs}
          tone="bg-rose-50 text-rose-600"
          active={type === "bug" && status === "active"}
          onClick={() => quickFilter({ type: "bug", status: "active" })}
        />
        <StatCard
          icon={FiStar}
          label="Open feature requests"
          value={summary.openFeatures}
          tone="bg-violet-50 text-violet-600"
          active={type === "feature" && status === "active"}
          onClick={() => quickFilter({ type: "feature", status: "active" })}
        />
        <StatCard
          icon={FiLoader}
          label="Being worked on"
          value={summary.inProgress}
          tone="bg-amber-50 text-amber-600"
          active={!type && status === "in_progress"}
          onClick={() => quickFilter({ status: "in_progress" })}
        />
        <StatCard
          icon={FiCheckCircle}
          label="Done in the last 30 days"
          value={summary.doneLast30Days}
          tone="bg-emerald-50 text-emerald-600"
          active={!type && status === "resolved"}
          onClick={() => quickFilter({ status: "resolved" })}
        />
      </div>

      <div className="px-4 md:px-5 py-3 border-b border-slate-100 flex items-center gap-2 overflow-x-auto hide-scrollbar">
        <div className="relative min-w-[160px] flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or number"
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 outline-none focus:bg-white"
          />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className={selectClass}>
          <option value="">Bugs & features</option>
          <option value="bug">Bugs</option>
          <option value="feature">Feature requests</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
          <option value="">All statuses</option>
          <option value="active">Not finished</option>
          <option value="done">Finished</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>
        <select value={area} onChange={(e) => setArea(e.target.value)} className={selectClass}>
          <option value="">All areas</option>
          {MODULES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={selectClass}>
          <option value="new">Newest</option>
          <option value="votes">Most votes</option>
          <option value="updated">Recently updated</option>
        </select>
        <button
          type="button"
          onClick={() => setMine((v) => !v)}
          className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${
            mine ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-slate-50 text-slate-500 border-slate-200"
          }`}
        >
          Raised by me
        </button>
      </div>

      <div className="flex-1 overflow-hidden">
        <RequestsTable
          requests={requests}
          isLoading={isLoading}
          filtered={Boolean(query.search || type || status || area || mine)}
          onSelect={(r) => openRequest(r._id)}
          onReport={report}
        />
      </div>

      {selectedId && <RequestDetailDrawer id={selectedId} onClose={() => openRequest(null)} onOpen={openRequest} />}
    </section>
  );
};

export default Support;
