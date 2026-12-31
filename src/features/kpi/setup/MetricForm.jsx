import React, { useMemo, useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { useSaveItem } from "../api";
import { DIRECTIONS, MEASURES, PERIODS, REVIEWERS, SCOPES, UNITS, figure } from "../utils";
import { MonthField, startMonth } from "./shared";

const EMPTY = { name: "", purpose: "", sop: "", category: "", source: "manual", measure: "rating", direction: "higher", target: "", rangeMin: "", rangeMax: "", bands: [], cap: 100, unit: "", period: "monthly", prorate: true, reviewer: "head", evidence: "", exceptions: "", rubric: [], division: "", departments: [], positions: [], filters: { taskCategories: [], projects: [], scope: "self" } };
const blank = (v) => (v === null || v === undefined ? "" : v);
const fill = (item) => Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, item?.[k] === null || item?.[k] === undefined ? v : item[k]]));

const Pick = ({ label, options, value, onChange, hint }) => (
  <Field label={label} hint={hint} group>
    <select className={inputCls} value="" aria-label={label} onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
      <option value="">{value.length ? "Add another" : "All"}</option>
      {options.filter((o) => !value.includes(o.value)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
    {value.length > 0 && (
      <span className="flex flex-wrap gap-1.5 mt-2">
        {value.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-700 rounded-lg pl-2 pr-1 py-1">
            {options.find((o) => o.value === v)?.label || "Removed"}
            <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((x) => x !== v))}><FiX /></button>
          </span>
        ))}
      </span>
    )}
  </Field>
);
const named = (list) => list.map((x) => ({ value: x._id, label: x.name }));

const MetricForm = ({ item, setup, onClose }) => {
  const [form, setForm] = useState(() => fill(item));
  const [from, setFrom] = useState(() => startMonth(item));
  const [changeNote, setChangeNote] = useState("");
  const save = useSaveItem("metrics");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const input = (key, props = {}) => <input className={inputCls} value={blank(form[key])} onChange={(e) => set({ [key]: e.target.value })} {...props} />;
  const select = (key, options) => <select className={inputCls} value={form[key]} onChange={(e) => set({ [key]: e.target.value })}>{Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;

  const source = setup.sources.find((s) => s.key === form.source) || setup.sources[0];
  const groups = useMemo(() => [...new Set(setup.sources.map((s) => s.group))], [setup.sources]);
  const scored = !["zero"].includes(form.direction) && form.measure !== "passfail";
  const additive = ["count", "sum", "amount", "time"].includes(form.measure);
  const sample = form.measure === "rating" ? 4 : Math.round(Number(form.target) * 0.9 * 100) / 100;
  const filters = (patch) => set({ filters: { ...form.filters, ...patch } });

  const submit = (e) => {
    e.preventDefault();
    save.mutate({ id: item?._id, data: { ...form, effectiveFrom: from, changeNote, updatedAt: item?.status !== "approved" ? item?.updatedAt : undefined } }, { onSuccess: onClose });
  };
  return (
    <Drawer isOpen onClose={onClose} title={item ? `Edit ${item.name}` : "New KPI"} subtitle={item?.status === "approved" ? `Makes version ${item.version + 1} as a draft. The active version stays until that is approved.` : "Saved as a draft. It counts only after approval."}
      footer={<><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button type="submit" form="kpi-metric" className={btnPrimary} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save KPI"}</button></>}>
      <form id="kpi-metric" onSubmit={submit} className="space-y-4">
        <Field label="KPI name" required>{input("name", { required: true, maxLength: 200 })}</Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Category" required>
            <select className={inputCls} value={form.category} required onChange={(e) => set({ category: e.target.value })}>
              <option value="">Choose</option>
              {setup.settings.categories.filter((c) => !c.archived).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="SOP reference">{input("sop", { placeholder: "B6" })}</Field>
        </div>
        <Field label="Where the figure comes from" required hint={source.about}>
          <select className={inputCls} value={form.source} onChange={(e) => {
            const next = setup.sources.find((s) => s.key === e.target.value);
            set({ source: next.key, measure: next.measures.includes(form.measure) ? form.measure : next.measures[0], filters: { ...EMPTY.filters, scope: next.scopes.includes(form.filters.scope) ? form.filters.scope : "self" } });
          }}>
            {groups.map((g) => <optgroup key={g} label={g}>{setup.sources.filter((s) => s.group === g).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</optgroup>)}
          </select>
        </Field>
        {(source.scopes.length > 1 || source.filters.length > 0) && (
          <div className="border border-slate-100 rounded-2xl p-4 space-y-4">
            <p className="text-xs font-bold text-slate-700">Which records count</p>
            {source.scopes.length > 1 && <Field label="Whose records"><select className={inputCls} value={form.filters.scope} onChange={(e) => filters({ scope: e.target.value })}>{source.scopes.map((s) => <option key={s} value={s}>{SCOPES[s]}</option>)}</select></Field>}
            {source.filters.includes("taskCategories") && <Pick label="Task categories" options={named(setup.options.taskCategories)} value={form.filters.taskCategories || []} onChange={(taskCategories) => filters({ taskCategories })} />}
            {source.filters.includes("projects") && <Pick label="Clients" options={named(setup.options.projects)} value={form.filters.projects || []} onChange={(projects) => filters({ projects })} />}
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Measured as">{select("measure", Object.fromEntries(source.measures.map((m) => [m, MEASURES[m]])))}</Field>
          {form.measure !== "passfail" && <Field label="Rule">{select("direction", DIRECTIONS)}</Field>}
        </div>
        {scored && form.direction !== "range" && (
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={form.measure === "percent" ? "Target (%)" : "Target"} hint="Leave empty if it is not decided. It can't be approved without one.">{input("target", { type: "number", min: 0, step: "any" })}</Field>
            {!["percent", "rating", "sum"].includes(form.measure) && <Field label="Unit">{input("unit", { placeholder: "calls, days, ₹" })}</Field>}
          </div>
        )}
        {form.direction === "range" && <div className="grid grid-cols-2 gap-4"><Field label="From">{input("rangeMin", { type: "number", min: 0, step: "any" })}</Field><Field label="To">{input("rangeMax", { type: "number", min: 0, step: "any" })}</Field></div>}
        {["lower", "zero"].includes(form.direction) && form.measure !== "passfail" && (
          <Field label="Scoring bands" group hint="Optional. For example: up to 2 mistakes gives 50% of the marks.">
            <div className="space-y-2">
              {form.bands.map((b, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
                  up to <input type="number" min="0" step="any" className={inputCls} aria-label="Up to" value={blank(b.upTo)} onChange={(e) => set({ bands: form.bands.map((x, j) => (j === i ? { ...x, upTo: e.target.value } : x)) })} />
                  gives <input type="number" min="0" max="100" className={inputCls} aria-label="Percent of the marks" value={blank(b.percent)} onChange={(e) => set({ bands: form.bands.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)) })} /> %
                  <button type="button" aria-label="Remove band" onClick={() => set({ bands: form.bands.filter((_, j) => j !== i) })}><FiX /></button>
                </div>
              ))}
              <button type="button" className={btnSmall} onClick={() => set({ bands: [...form.bands, { upTo: "", percent: "" }] })}><FiPlus /> Add a band</button>
            </div>
          </Field>
        )}
        {scored && form.direction === "higher" && Number(form.target) > 0 && (
          <p className="text-xs bg-[#F0F6FF] text-slate-600 rounded-xl px-3 py-2.5 flex justify-between gap-3">
            <span>Example with 25 marks: {figure(sample, form)} ÷ {figure(form.target, form)} × 25</span>
            <b className="text-[#2f6fd6]">{Math.round(Math.min(form.cap / 100, sample / form.target) * 2500) / 100} / 25</b>
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          {additive && <Field label="The target is">{select("period", PERIODS)}</Field>}
          <Field label="Most marks it can give (%)">{input("cap", { type: "number", min: 1, max: 100 })}</Field>
          <Field label="Who enters or checks it">{select("reviewer", REVIEWERS)}</Field>
        </div>
        {additive && form.period !== "daily" && <label className="flex items-start gap-2 text-xs text-slate-600"><input type="checkbox" className="mt-0.5" checked={form.prorate} onChange={(e) => set({ prorate: e.target.checked })} /> Lower the target for approved leave and for joining during the month</label>}
        {form.measure === "rating" && (
          <Field label="What each rating means" group>
            {form.rubric.length === 0 ? <button type="button" className={btnSmall} onClick={() => set({ rubric: setup.options.rubric })}>Use the standard 1 to 5 scale</button> : (
              <div className="space-y-2">{form.rubric.map((r, i) => <div key={i} className="flex items-center gap-2"><b className="text-sm w-4">{r.score}</b><input className={inputCls} aria-label={`Meaning of ${r.score}`} value={r.label} onChange={(e) => set({ rubric: form.rubric.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} /></div>)}</div>
            )}
          </Field>
        )}
        <Field label="Purpose"><textarea rows={2} className={inputCls} value={form.purpose} onChange={(e) => set({ purpose: e.target.value })} /></Field>
        <Field label="Evidence needed">{input("evidence")}</Field>
        <Field label="Exceptions">{input("exceptions")}</Field>
        <div className="border border-slate-100 rounded-2xl p-4 space-y-4">
          <p className="text-xs font-bold text-slate-700">Who it applies to</p>
          <Field label="Business unit">{select("division", UNITS)}</Field>
          <Pick label="Departments" options={named(setup.options.departments)} value={form.departments} onChange={(departments) => set({ departments })} />
          <Pick label="Positions" options={setup.options.positions.map((p) => ({ value: p, label: p }))} value={form.positions} onChange={(positions) => set({ positions })} />
        </div>
        <MonthField value={from} onChange={setFrom} />
        {item && <Field label="Why it changes"><input className={inputCls} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} /></Field>}
      </form>
    </Drawer>
  );
};

export default MetricForm;
