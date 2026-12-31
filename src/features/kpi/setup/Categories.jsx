import React, { useState } from "react";
import { FiPlus } from "react-icons/fi";
import { Card, ConfirmModal, Field, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { useSaveSettings, useSetMode } from "../api";
import { sumOf } from "../utils";

const NUMBERS = [
  ["reviewDay", "Review opens on day", "Of the next month. Reviewers see the reminder from this day"],
  ["remindEveryDays", "Remind every (days)", "Until the reviews are done"],
  ["appealDays", "Days to appeal", "Working days after the result"],
  ["maxPoints", "Most points in one adjustment", "Plus or minus"],
  ["maxPointsMonth", "Most adjusted points for one person in a month", "Plus and minus together"],
];

const Categories = ({ setup }) => {
  const { settings, access } = setup;
  const [form, setForm] = useState(() => ({ ...settings }));
  const [mode, setMode] = useState(null);
  const save = useSaveSettings();
  const changeMode = useSetMode();
  const can = access.approve;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const row = (i, patch) => set({ categories: form.categories.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const total = sumOf(form.categories.filter((c) => !c.archived), (c) => c.weight);
  const { categories, complexity, severity, staffView, calibration, ...rest } = form;
  const send = () => save.mutate({ categories, complexity, severity, staffView, calibration, ...Object.fromEntries(NUMBERS.map(([k]) => [k, rest[k]])) });
  return (
    <fieldset disabled={!can} className="space-y-4">
      {!can && <p className="text-xs text-slate-500">Only people who approve KPI can change these.</p>}
      <Card title="Categories" subtitle="The standard marks for each part of a scorecard" actions={can && <button type="button" className={btnSmall} onClick={() => set({ categories: [...form.categories, { name: "", description: "", weight: 0, archived: false }] })}><FiPlus /> Add category</button>}>
        <div className="space-y-3">
          {form.categories.map((c, i) => (
            <div key={c.key || i} className={`grid grid-cols-[minmax(0,1fr)_80px_auto] sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_80px_auto] gap-2 items-center ${c.archived ? "opacity-60" : ""}`}>
              <input className={inputCls} aria-label="Category name" value={c.name} onChange={(e) => row(i, { name: e.target.value })} />
              <input className={`${inputCls} hidden sm:block`} aria-label={`What ${c.name} covers`} value={c.description} onChange={(e) => row(i, { description: e.target.value })} />
              <input className={inputCls} type="number" min="0" max="100" step="0.5" aria-label={`Marks of ${c.name}`} value={c.weight} onChange={(e) => row(i, { weight: e.target.value })} />
              <button type="button" className={btnSmall} onClick={() => (c.key ? row(i, { archived: !c.archived }) : set({ categories: form.categories.filter((_, j) => j !== i) }))}>{!c.key ? "Remove" : c.archived ? "Restore" : "Archive"}</button>
            </div>
          ))}
        </div>
        <p className={`text-xs font-semibold mt-3 ${total === 100 ? "text-emerald-700" : "text-red-600"}`}>{total} of 100 marks</p>
      </Card>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Complexity" subtitle="Multiplies a task's points in the KPI only. Set on a task before work starts, then locked">
          <div className="grid grid-cols-2 gap-3">
            {form.complexity.map((c, i) => <Field key={c.key} label={c.label}><input type="number" min="0.1" max="5" step="0.05" className={inputCls} value={c.multiplier} onChange={(e) => set({ complexity: form.complexity.map((x, j) => (j === i ? { ...x, multiplier: e.target.value } : x)) })} /></Field>)}
          </div>
        </Card>
        <Card title="Re-work severity" subtitle="How much of a task's first-pass result a mistake takes away (%)">
          <div className="grid grid-cols-3 gap-3">
            {["minor", "major", "critical"].map((s) => <Field key={s} label={s[0].toUpperCase() + s.slice(1)}><input type="number" min="0" max="100" className={inputCls} value={form.severity[s]} onChange={(e) => set({ severity: { ...form.severity, [s]: e.target.value } })} /></Field>)}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">A re-work without a severity takes away 100%. This applies to every month that is not locked.</p>
        </Card>
      </div>
      <Card title="Reviews and limits">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {NUMBERS.map(([k, label, hint]) => <Field key={k} label={label} hint={hint}><input type="number" min="1" className={inputCls} value={form[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>)}
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 mt-4"><input type="checkbox" checked={form.calibration} onChange={(e) => set({ calibration: e.target.checked })} /> A review must be calibrated before it is approved</label>
        <label className="flex items-center gap-2 text-sm text-slate-700 mt-2"><input type="checkbox" checked={form.staffView} onChange={(e) => set({ staffView: e.target.checked })} /> Staff can see their own KPI during the pilot</label>
      </Card>
      {can && <div className="flex justify-end"><button type="button" className={btnPrimary} disabled={save.isPending || total !== 100} onClick={send}>{save.isPending ? "Saving…" : "Save settings"}</button></div>}
      {access.isAdmin && (
        <Card title={settings.mode === "pilot" ? "Pilot mode is on" : "KPI is live"} subtitle="Scores never change salary, incentive or commission, in the pilot or after it.">
          <button type="button" className={btnGhost} onClick={() => setMode(settings.mode === "pilot" ? "live" : "pilot")}>{settings.mode === "pilot" ? "End the pilot" : "Go back to the pilot"}</button>
        </Card>
      )}
      <ConfirmModal isOpen={Boolean(mode)} onClose={() => setMode(null)} busy={changeMode.isPending} title={mode === "live" ? "End the pilot?" : "Go back to the pilot?"} message={mode === "live" ? "Every employee with a template will see their score. Do this only after the CEO has approved it." : "Results locked from now on are marked as pilot."} reasonLabel="Who approved this" reasonRequired confirmLabel={mode === "live" ? "End the pilot" : "Go back"} onConfirm={(note) => changeMode.mutate({ mode, note }, { onSuccess: () => setMode(null) })} />
    </fieldset>
  );
};

export default Categories;
