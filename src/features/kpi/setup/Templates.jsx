import React, { useEffect, useMemo, useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { EmptyState, Field, StatusBadge, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { useSaveItem, useSeed } from "../api";
import { Box } from "../components";
import { ITEM_STATUS, UNITS, families, monthText, sumOf, targetText } from "../utils";
import { ItemActions, MonthField, startMonth } from "./shared";

const order = (row) => Number(String(row.shown.sop || "").replace(/\D/g, "")) || 999;

const Editor = ({ item, setup, metrics, onDone, onCancel }) => {
  const [form, setForm] = useState(() => ({ name: item?.name || "", sop: item?.sop || "", description: item?.description || "", division: item?.division || "", positions: item?.positions || [], lines: (item?.lines || []).map((l) => ({ ...l, target: l.target ?? "" })) }));
  const [from, setFrom] = useState(() => startMonth(item));
  const [search, setSearch] = useState("");
  const save = useSaveItem("templates");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const total = sumOf(form.lines, (l) => l.weight);
  const line = (i, patch) => set({ lines: form.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const { categories } = setup.settings;
  const used = new Set(form.lines.map((l) => l.metric));
  const found = search.trim() ? [...metrics.values()].filter((m) => !used.has(m.family) && m.state !== "archived" && `${m.name} ${m.shown.sop}`.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 8) : [];
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ id: item?._id, data: { ...form, effectiveFrom: from, updatedAt: item && item.status !== "approved" ? item.updatedAt : undefined } }, { onSuccess: (d) => onDone(d.item.family) });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Template name" required><input required className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="SOP reference"><input className={inputCls} value={form.sop} onChange={(e) => set({ sop: e.target.value })} /></Field>
          <Field label="Business unit"><select className={inputCls} value={form.division} onChange={(e) => set({ division: e.target.value })}>{Object.entries(UNITS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
      </div>
      <MonthField value={from} onChange={setFrom} />
      {categories.map((c) => {
        const own = form.lines.map((l, i) => ({ l, i, m: metrics.get(l.metric) })).filter((x) => x.m?.shown.category === c.key);
        if (!own.length) return null;
        const marks = sumOf(own, (x) => x.l.weight);
        return (
          <div key={c.key} className="border border-slate-100 rounded-2xl p-3">
            <p className="text-xs font-bold text-slate-700 mb-2">{c.name} <span className={`font-semibold ${marks === c.weight ? "text-slate-500" : "text-amber-700"}`}>{marks} of the usual {c.weight} marks</span></p>
            <div className="space-y-2">
              {own.map(({ l, i, m }) => (
                <div key={l.metric} className="grid grid-cols-[minmax(0,1fr)_96px_76px_24px] gap-2 items-center">
                  <span className="text-sm text-slate-800 min-w-0">{m.name}<span className="block text-xs text-slate-500">KPI target: {targetText(m.shown)}</span></span>
                  {["passfail"].includes(m.shown.measure) || ["zero", "range"].includes(m.shown.direction) ? <span className="text-xs text-slate-500">{targetText(m.shown)}</span> : <input type="number" min="0" step="any" className={inputCls} aria-label={`Target of ${m.name} on this template`} placeholder="Target" value={l.target} onChange={(e) => line(i, { target: e.target.value })} />}
                  <input type="number" min="0" max="100" step="0.5" className={inputCls} aria-label={`Marks of ${m.name}`} value={l.weight} onChange={(e) => line(i, { weight: e.target.value })} />
                  <button type="button" className="text-slate-400 hover:text-red-600" aria-label={`Remove ${m.name}`} onClick={() => set({ lines: form.lines.filter((_, j) => j !== i) })}><FiX /></button>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <Field label="Add a KPI" group hint="A target here replaces the KPI's own target for this template only.">
        <input className={inputCls} placeholder="Type a KPI name" aria-label="Find a KPI to add" value={search} onChange={(e) => setSearch(e.target.value)} />
        {found.length > 0 && <ul className="mt-1 border border-slate-100 rounded-xl divide-y divide-slate-50">{found.map((m) => <li key={m.family}><button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50" onClick={() => { set({ lines: [...form.lines, { metric: m.family, weight: 5, target: "" }] }); setSearch(""); }}><FiPlus className="inline mr-2" />{m.name}</button></li>)}</ul>}
        {search.trim() && !found.length && <p className="text-xs text-slate-500 mt-1">No KPI with this name</p>}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={`text-xs font-semibold ${total === 100 ? "text-emerald-700" : "text-red-600"}`}>{total} of 100 marks</p>
        <div className="flex gap-2"><button type="button" className={btnGhost} onClick={onCancel}>Cancel</button><button className={btnPrimary} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save draft"}</button></div>
      </div>
    </form>
  );
};

const Templates = ({ setup, onEditMetric }) => {
  const { access } = setup;
  const rows = useMemo(() => families(setup.templates, setup.month).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)), [setup.templates, setup.month]);
  const metrics = useMemo(() => new Map(families(setup.metrics, setup.month).map((m) => [m.family, m])), [setup.metrics, setup.month]);
  const [picked, setPicked] = useState(null);
  const [editing, setEditing] = useState(null); // "new" or the family
  const [search, setSearch] = useState("");
  const seed = useSeed();
  const row = rows.find((r) => r.family === picked) || rows.find((r) => r.state !== "archived");
  useEffect(() => { if (picked && !rows.some((r) => r.family === picked)) setPicked(null); }, [rows, picked]);

  const seedButton = access.configure && !setup.templates.some((t) => t.seedKey) && <button className={btnPrimary} disabled={seed.isPending} onClick={() => seed.mutate()}>{seed.isPending ? "Adding…" : "Load the 20 SOP templates"}</button>;
  if (!rows.length && editing !== "new") return <EmptyState title="No templates yet" text="Load the SOP's 20 positions as drafts, or make your own. Nothing is scored until you approve it." action={<div className="flex flex-wrap justify-center gap-2">{seedButton}{access.configure && <button className={btnGhost} onClick={() => setEditing("new")}>New template</button>}</div>} />;

  const source = Object.fromEntries(setup.sources.map((s) => [s.key, s.label]));
  const lines = (row?.shown.lines || []).map((l) => ({ ...l, m: metrics.get(l.metric) })).filter((l) => l.m);
  const total = sumOf(row?.shown.lines || [], (l) => l.weight);
  const missing = lines.filter((l) => targetText(l.m.shown, l.target ?? l.m.shown.target) === "Not set").length;
  return (
    <div className="grid lg:grid-cols-[220px_minmax(0,1fr)] gap-4">
      <div className="border border-slate-100 rounded-2xl p-3 h-fit">
        <input className={inputCls} placeholder="Search positions" aria-label="Search templates" value={search} onChange={(e) => setSearch(e.target.value)} />
        <ul className="mt-2 max-h-56 lg:max-h-[520px] overflow-y-auto">
          {rows.filter((r) => r.name.toLowerCase().includes(search.toLowerCase())).map((r) => (
            <li key={r.family}>
              <button type="button" onClick={() => { setPicked(r.family); setEditing(null); }} className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-2 ${row?.family === r.family && editing !== "new" ? "bg-[#ECF3FF] text-[#2f6fd6] font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
                <span className="min-w-0">{r.name}</span>
                <span className={`w-2 h-2 rounded-full shrink-0 ${r.state === "approved" ? "bg-emerald-500" : r.state === "review" ? "bg-amber-400" : "bg-slate-300"}`} title={ITEM_STATUS[r.state].label} />
              </button>
            </li>
          ))}
        </ul>
        {access.configure && <button className={`${btnGhost} w-full mt-2`} onClick={() => setEditing("new")}>New template</button>}
        {rows.length > 0 && seedButton && <div className="mt-2">{seedButton}</div>}
      </div>
      <div className="border border-slate-100 rounded-2xl p-4 min-w-0">
        {editing ? (
          <Editor key={editing} item={editing === "new" ? null : row.shown} setup={setup} metrics={metrics} onCancel={() => setEditing(null)} onDone={(family) => { setPicked(family); setEditing(null); }} />
        ) : row && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">{row.name} <StatusBadge status={row.state} map={ITEM_STATUS} /></h3>
                <p className="text-xs text-slate-500 mt-0.5">{[UNITS[row.shown.division], row.shown.sop && `SOP ${row.shown.sop}`, `version ${row.shown.version}`].filter(Boolean).join(" · ")}</p>
                {row.draft && row.current && <p className="text-xs text-slate-500">Version {row.current.version} stays active until this is approved</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {access.configure && row.state !== "archived" && <button className={btnGhost} onClick={() => setEditing(row.family)}>Edit template</button>}
                <ItemActions kind="templates" row={row} access={access} label={row.name} onGone={() => setPicked(null)} />
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
              <Box label="Total marks" value={`${total} / 100`} tone={total === 100 ? undefined : "text-red-600"} />
              <Box label="Categories" value={new Set(lines.map((l) => l.m.shown.category)).size} />
              <Box label="Starts" value={monthText(row.shown.effectiveFrom)} />
              <Box label="Targets to decide" value={missing} tone={missing ? "text-amber-600" : undefined} sub={missing ? "Needed before approval" : undefined} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-100"><th className="py-2 pr-3 font-semibold">KPI</th><th className="py-2 pr-3 font-semibold">Source</th><th className="py-2 pr-3 font-semibold">Target</th><th className="py-2 pr-3 font-semibold text-right">Marks</th><th className="py-2" /></tr></thead>
                {setup.settings.categories.map((c) => {
                  const own = lines.filter((l) => l.m.shown.category === c.key);
                  if (!own.length) return null;
                  return (
                    <tbody key={c.key}>
                      <tr className="bg-slate-50/70"><td colSpan={3} className="py-1.5 px-2 text-xs font-bold text-slate-700">{c.name}</td><td className="py-1.5 pr-3 text-xs font-bold text-slate-700 text-right">{sumOf(own, (l) => l.weight)}</td><td /></tr>
                      {own.map((l) => {
                        const target = targetText(l.m.shown, l.target ?? l.m.shown.target);
                        return (
                          <tr key={l.metric} className="border-b border-slate-50">
                            <td className="py-2.5 px-2 text-slate-800">{l.m.name}</td>
                            <td className="py-2.5 pr-3 text-xs text-slate-600">{l.m.shown.source === "manual" ? "Checked by a person" : source[l.m.shown.source]}</td>
                            <td className={`py-2.5 pr-3 whitespace-nowrap ${target === "Not set" ? "text-amber-700 font-semibold" : "text-slate-700"}`}>{target}</td>
                            <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{l.weight}</td>
                            <td className="py-2.5 text-right">{access.configure && <button className={btnSmall} onClick={() => onEditMetric(l.m.shown)}>Edit KPI</button>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  );
                })}
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Templates;
