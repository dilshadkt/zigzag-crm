import React, { useMemo, useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { EmptyState, Field, Spinner, StatusBadge, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { errorText, useAllocationPreview, useSaveItem } from "../api";
import { Box, Combined, MonthPicker, Note } from "../components";
import { ITEM_STATUS, UNITS, families, monthText, sumOf, targetText, thisMonth } from "../utils";
import { ItemActions, MonthField, startMonth } from "./shared";

const clean = (roles) => roles.map((r) => ({ template: r.template, division: r.division || "", percent: r.percent, overrides: (r.overrides || []).filter((o) => o.target !== "" && o.target !== null) }));

const Person = ({ person, row, setup, templates, metrics }) => {
  const { access } = setup;
  const saved = row?.shown;
  const [roles, setRoles] = useState(() => (saved?.roles || []).map((r) => ({ ...r })));
  const [from, setFrom] = useState(() => startMonth(saved));
  const [note, setNote] = useState(saved?.note || "");
  const [month, setMonth] = useState(thisMonth());
  const [targets, setTargets] = useState(null);
  const save = useSaveItem("allocations");
  const total = sumOf(roles, (r) => r.percent);
  const ready = roles.length > 0 && total === 100 && roles.every((r) => r.template);
  const preview = useAllocationPreview(ready ? { employee: person._id, month, roles: clean(roles) } : null);
  const line = (i, patch) => setRoles((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const usable = templates.filter((t) => t.state !== "archived");
  const card = preview.data?.card;
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-4">
      <div className="border border-slate-100 rounded-2xl p-4 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">{person.name} {row && <StatusBadge status={row.state} map={ITEM_STATUS} />}</h3>
            <p className="text-xs text-slate-500">{[person.position, person.department?.name].filter(Boolean).join(" · ")}</p>
          </div>
          {row && <div className="flex flex-wrap gap-2"><ItemActions kind="allocations" row={row} access={access} label={`${person.name}'s templates`} /></div>}
        </div>
        <div className="grid grid-cols-3 gap-3 my-4">
          <Box label="Templates" value={roles.length} />
          <Box label="Total" value={`${total}%`} tone={total === 100 ? undefined : "text-red-600"} />
          <Box label="Score" value={ready && card ? `${card.score ?? card.provisional ?? "–"}` : "–"} sub={ready && card ? monthText(month) : undefined} />
        </div>
        <ul className="space-y-3">
          {roles.map((r, i) => {
            const t = templates.find((x) => x.family === r.template);
            return (
              <li key={i} className="border border-slate-100 rounded-2xl p-3">
                <div className="grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_150px_90px_auto] gap-2 items-end">
                  <Field label="KPI template" className="col-span-2 md:col-span-1"><select className={inputCls} value={r.template} onChange={(e) => line(i, { template: e.target.value, overrides: [], division: templates.find((x) => x.family === e.target.value)?.shown.division || "" })}><option value="">Choose</option>{usable.map((x) => <option key={x.family} value={x.family}>{x.name}{x.state === "approved" ? "" : ` (${ITEM_STATUS[x.state].label.toLowerCase()})`}</option>)}</select></Field>
                  <Field label="Business unit"><select className={inputCls} value={r.division || ""} onChange={(e) => line(i, { division: e.target.value })}>{Object.entries(UNITS).map(([k, l]) => <option key={k} value={k}>{k ? l : "As the template"}</option>)}</select></Field>
                  <Field label="Share (%)"><input type="number" min="1" max="100" className={inputCls} value={r.percent} onChange={(e) => line(i, { percent: e.target.value })} /></Field>
                  <button type="button" className="h-10 px-2 text-slate-400 hover:text-red-600" aria-label="Remove this template" onClick={() => setRoles(roles.filter((_, j) => j !== i))}><FiX /></button>
                </div>
                {t && (
                  <>
                    <button type="button" className={`${btnSmall} mt-2`} aria-expanded={targets === i} onClick={() => setTargets(targets === i ? null : i)}>Own targets{r.overrides?.length ? ` (${r.overrides.length})` : ""}</button>
                    {targets === i && (
                      <div className="grid sm:grid-cols-2 gap-3 mt-3">
                        {t.shown.lines.map((l) => {
                          const m = metrics.get(l.metric);
                          if (!m || m.shown.measure === "passfail" || ["zero", "range"].includes(m.shown.direction)) return null;
                          const own = r.overrides?.find((o) => o.metric === l.metric);
                          return <Field key={l.metric} label={m.name}><input type="number" min="0" step="any" className={inputCls} placeholder={targetText(m.shown, l.target ?? m.shown.target)} value={own?.target ?? ""} onChange={(e) => line(i, { overrides: [...(r.overrides || []).filter((o) => o.metric !== l.metric), ...(e.target.value === "" ? [] : [{ metric: l.metric, target: e.target.value }])] })} /></Field>;
                        })}
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {access.configure && <button type="button" className={`${btnGhost} mt-3`} onClick={() => setRoles([...roles, { template: "", division: "", percent: Math.max(0, 100 - total) || "", overrides: [] }])}><FiPlus /> Add KPI template</button>}
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <MonthField value={from} onChange={setFrom} />
          <Field label="Note"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <p className={`text-xs font-semibold ${total === 100 ? "text-emerald-700" : "text-red-600"}`}>{total === 100 ? "The shares add up to 100%" : `The shares must add up to 100%. Now ${total}%.`}</p>
          {access.configure && <button className={btnPrimary} disabled={!ready || save.isPending} onClick={() => save.mutate({ id: saved?._id, data: { employee: person._id, roles: clean(roles), note, effectiveFrom: from, updatedAt: saved && saved.status !== "approved" ? saved.updatedAt : undefined } })}>{save.isPending ? "Saving…" : "Save allocation"}</button>}
        </div>
      </div>
      <div className="border border-slate-100 rounded-2xl p-4 h-fit">
        <div className="flex items-center justify-between gap-2 mb-4"><h3 className="text-sm font-bold text-slate-800">Preview</h3><MonthPicker value={month} onChange={setMonth} /></div>
        {!ready ? <p className="text-sm text-slate-500 py-6">Choose the templates and shares to see the score they would give.</p> : preview.isError ? <p className="text-sm text-red-600">{errorText(preview.error)}</p> : !card ? <Spinner label="Working it out" /> : (
          <div className={preview.isFetching ? "opacity-60" : ""}>
            <Combined card={card} />
            {preview.data.warnings.length > 0 && <div className="mt-4"><Note tone="amber">{preview.data.warnings.join(". ")}</Note></div>}
          </div>
        )}
      </div>
    </div>
  );
};

const Allocation = ({ setup }) => {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState(null);
  const rows = useMemo(() => new Map(families(setup.allocations, setup.month).map((r) => [r.family, r])), [setup.allocations, setup.month]);
  const templates = useMemo(() => families(setup.templates, setup.month).sort((a, b) => a.name.localeCompare(b.name)), [setup.templates, setup.month]);
  const metrics = useMemo(() => new Map(families(setup.metrics, setup.month).map((m) => [m.family, m])), [setup.metrics, setup.month]);
  const names = new Map(templates.map((t) => [t.family, t.name]));
  const people = setup.options.employees.filter((e) => `${e.name} ${e.position} ${e.department?.name || ""}`.toLowerCase().includes(search.toLowerCase()));
  const person = setup.options.employees.find((e) => e._id === picked);
  if (!templates.length) return <EmptyState title="Make a template first" text="Then give it to employees here." />;
  if (person) {
    const row = rows.get(person._id);
    return (
      <>
        <button className={`${btnSmall} mb-3`} onClick={() => setPicked(null)}>All employees</button>
        <Person key={`${person._id}-${row?.shown._id}-${row?.shown.updatedAt}`} person={person} row={row} setup={setup} templates={templates} metrics={metrics} />
      </>
    );
  }
  return (
    <>
      <input className={inputCls} placeholder="Search a person, position or department" aria-label="Search employees" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="mt-3 divide-y divide-slate-100 border border-slate-100 rounded-2xl">
        {people.map((p) => {
          const row = rows.get(p._id);
          return (
            <li key={p._id}>
              <button className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50" onClick={() => setPicked(p._id)}>
                <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{p.name}</span><span className="block text-xs text-slate-500">{[p.position, p.department?.name].filter(Boolean).join(" · ")}</span></span>
                <span className="text-right shrink-0 max-w-[55%]">
                  {row ? <><span className="block text-xs text-slate-600">{row.shown.archived ? "" : row.shown.roles.map((r) => `${names.get(r.template) || "Removed"} ${r.percent}%`).join(", ")}</span><StatusBadge status={row.state} map={ITEM_STATUS} /></> : <span className="text-xs text-slate-500">No template</span>}
                </span>
              </button>
            </li>
          );
        })}
        {!people.length && <li className="py-8 text-center text-sm text-slate-500">Nobody found</li>}
      </ul>
    </>
  );
};

export default Allocation;
