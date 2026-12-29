import React, { useState } from "react";
import { FiCheckCircle, FiDownload, FiPrinter } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { downloadCsv } from "../accounts/utils/format";
import { EmptyState, ErrorState, Pagination, Spinner, StatusBadge, btnSmall, inputCls } from "../accounts/components/ui";
import { fetchUnfinished, useSummary, useUnfinished } from "./api";
import { KIND_TEXT, REPEAT_DAYS, ROW_STATE, dayText, dueText, printTable } from "./utils";

const STATES = [["waiting", "Waiting for a decision"], ["escalated", "With management"], ["action", "Actions open"], ["closed", "Decided"], ["all", "Everything"]];

/** Every unfinished task from the reports, with who has to do something about it. */
const Unfinished = ({ state, onState, onOpen }) => {
  const [filters, setFilters] = useState({ department: "", employee: "", cause: "", repeated: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const params = Object.fromEntries(Object.entries({ ...filters, state }).filter(([, v]) => v));
  const { data, isLoading, isError, error, refetch } = useUnfinished({ ...params, page });
  // Names for the filters
  const { data: lists } = useSummary({});
  const set = (patch) => {
    setPage(1);
    setFilters((f) => ({ ...f, ...patch }));
  };

  const save = async (print) => {
    setExporting(true);
    try {
      const all = await fetchUnfinished(params);
      const table = [
        ["Day", "Employee", "Department", "Client", "Task", "What happened", "Due", "First due", "Days unfinished", "Cause", "Reason", "Status", "With", "Action by", "Last decision"],
        ...all.rows.map((r) => {
          const last = r.log[r.log.length - 1];
          return [r.day, r.employeeName, r.departmentName, r.projectName, r.title, KIND_TEXT[r.kind], r.dueDay, r.originalDueDay, r.repeatDays, all.causes[r.cause], r.reason, ROW_STATE[r.state]?.label, r.ownerName, r.actionDueDay, last ? `${last.name}: ${last.note}` : ""];
        }),
      ];
      const title = `Unfinished work ${all.from} to ${all.to}`;
      if (print) {
        if (!printTable(title, `${all.rows.length} rows`, table)) toast.error("Allow pop-ups to print");
      } else downloadCsv(`${title}.csv`, table);
      if (all.total > all.rows.length) toast(`Only the first ${all.rows.length} of ${all.total} rows are included`);
    } catch (e) {
      toast.error(e?.message || "Could not export");
    } finally {
      setExporting(false);
    }
  };

  const select = (label, key, options) => (
    <select className={`${inputCls} !w-auto max-w-full`} aria-label={label} value={filters[key]} onChange={(e) => set({ [key]: e.target.value })}>
      <option value="">{label}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${inputCls} !w-auto`} aria-label="Status" value={state} onChange={(e) => { setPage(1); onState(e.target.value); }}>{STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        {select("All departments", "department", (lists?.departments || []).map((d) => [d._id, d.name]))}
        {select("Everyone", "employee", (lists?.people || []).map((p) => [p._id, p.name]))}
        {select("All causes", "cause", Object.entries(data?.causes || {}))}
        <input type="date" className={`${inputCls} !w-auto`} aria-label="From" value={filters.from || data?.from || ""} max={filters.to || data?.today} onChange={(e) => set({ from: e.target.value })} />
        <input type="date" className={`${inputCls} !w-auto`} aria-label="To" value={filters.to || data?.to || ""} max={data?.today} onChange={(e) => set({ to: e.target.value })} />
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={filters.repeated === "1"} onChange={(e) => set({ repeated: e.target.checked ? "1" : "" })} /> Unfinished {REPEAT_DAYS} days or more</label>
        <span className="ml-auto flex gap-2">
          <button className={btnSmall} disabled={exporting || !data?.total} onClick={() => save(false)}><FiDownload /> CSV</button>
          <button className={btnSmall} disabled={exporting || !data?.total} onClick={() => save(true)}><FiPrinter /> Print / PDF</button>
        </span>
      </div>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.rows.length === 0 ? (
        <EmptyState icon={FiCheckCircle} title={state === "waiting" ? "Nothing waiting for a decision" : "Nothing here"} />
      ) : (
        <>
          <ul className="space-y-2">
            {data.rows.map((r) => {
              const overdue = r.state === "action" && r.actionDueDay < data.today;
              return (
                <li key={r._id}>
                  <button type="button" className="w-full text-left border border-slate-100 rounded-2xl p-4 hover:border-[#3F8CFF]/40" onClick={() => onOpen(r.reportId)}>
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-slate-800 break-words">{r.title}</span>
                        <span className="block text-xs text-slate-500 mt-0.5">{[r.employeeName, r.departmentName, r.projectName, dueText(r), `report of ${dayText(r.day)}`].filter(Boolean).join(" · ")}</span>
                      </span>
                      <StatusBadge status={r.state} map={ROW_STATE} />
                    </span>
                    <span className="block text-sm text-slate-700 mt-2 break-words"><b className="font-semibold">{data.causes[r.cause]}:</b> {r.reason}</span>
                    {(r.repeatDays >= REPEAT_DAYS || r.state === "action") && (
                      <span className="block text-xs font-semibold mt-1">
                        {r.repeatDays >= REPEAT_DAYS && <span className="text-red-600 mr-3">Unfinished on {r.repeatDays} days</span>}
                        {r.state === "action" && <span className={overdue ? "text-red-600" : "text-orange-700"}>{r.ownerName}, by {dayText(r.actionDueDay)}{overdue ? " (overdue)" : ""}</span>}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
};

export default Unfinished;
