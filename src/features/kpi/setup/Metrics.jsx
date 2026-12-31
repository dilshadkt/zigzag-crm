import React, { useState } from "react";
import { EmptyState, Pagination, StatusBadge, Table, inputCls } from "../../accounts/components/ui";
import { Note } from "../components";
import { ITEM_STATUS, MEASURES, families, monthText, targetText } from "../utils";
import { ItemActions } from "./shared";

const SIZE = 20;
const Metrics = ({ setup, onEdit }) => {
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState(null);
  const source = Object.fromEntries(setup.sources.map((s) => [s.key, s.label]));
  const names = Object.fromEntries(setup.settings.categories.map((c) => [c.key, c.name]));
  const rows = families(setup.metrics, setup.month)
    .filter((r) => (state ? r.state === state : r.state !== "archived") && (!category || r.shown.category === category) && `${r.name} ${source[r.shown.source]} ${r.shown.sop}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  const pages = Math.ceil(rows.length / SIZE);
  const at = Math.min(page, pages || 1);
  const open = rows.find((r) => r.family === picked);
  const filter = (fn) => (e) => { fn(e.target.value); setPage(1); };
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-3">
        <input className={`${inputCls} flex-1 min-w-[180px]`} placeholder="Search a KPI or source" aria-label="Search KPIs" value={search} onChange={filter(setSearch)} />
        <select className={`${inputCls} !w-auto`} aria-label="Category" value={category} onChange={filter(setCategory)}><option value="">All categories</option>{setup.settings.categories.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select>
        <select className={`${inputCls} !w-auto`} aria-label="Status" value={state} onChange={filter(setState)}><option value="">All in use</option>{Object.entries(ITEM_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
      </div>
      {open && (
        <div className="border border-[#3F8CFF]/30 rounded-2xl p-4 mb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-800">{open.name}</p>
              <p className="text-xs text-slate-500">{[names[open.shown.category], source[open.shown.source], `target ${targetText(open.shown)}`, `version ${open.shown.version}`, `from ${monthText(open.shown.effectiveFrom)}`].join(" · ")}</p>
              {open.shown.purpose && <p className="text-xs text-slate-600 mt-1">{open.shown.purpose}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {setup.access.configure && open.state !== "archived" && <button className="inline-flex items-center h-10 px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => onEdit(open.shown)}>Edit</button>}
              <ItemActions kind="metrics" row={open} access={setup.access} label={open.name} onGone={() => setPicked(null)} />
            </div>
          </div>
        </div>
      )}
      <Table
        rows={rows.slice((at - 1) * SIZE, at * SIZE)}
        rowKey={(r) => r.family}
        onRowClick={(r) => setPicked(r.family === picked ? null : r.family)}
        rowClassName={(r) => (r.family === picked ? "bg-[#F0F6FF]" : "")}
        empty={<EmptyState title="No KPIs here" text="Add one, or load the SOP templates." />}
        columns={[
          { key: "name", title: "KPI name", render: (r) => <><b className="font-semibold text-slate-800">{r.name}</b><span className="block text-xs text-slate-500">{names[r.shown.category]}{r.shown.sop && ` · SOP ${r.shown.sop}`}</span></> },
          { key: "source", title: "Source", render: (r) => source[r.shown.source] },
          { key: "type", title: "Type", render: (r) => MEASURES[r.shown.measure] },
          { key: "target", title: "Target", render: (r) => targetText(r.shown) },
          { key: "status", title: "Status", render: (r) => <StatusBadge status={r.state} map={ITEM_STATUS} /> },
        ]}
      />
      <Pagination page={at} pages={pages} total={rows.length} onPage={setPage} />
      <Note>KPIs only read the CRM's existing records. Nothing is entered twice, and a KPI without records is checked by a person.</Note>
    </div>
  );
};

export default Metrics;
