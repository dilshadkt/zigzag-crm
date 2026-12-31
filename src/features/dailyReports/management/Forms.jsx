import React, { useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { Card, Drawer, ErrorState, Field, Spinner, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { newKey } from "../otherWork/utils";
import { idOf, stamp } from "../utils";
import { useForms, useOptions, useSaveForm, useSaveSettings } from "./api";
import { AUDIENCE, FREQUENCY } from "./utils";

const TYPES = { text: "Text", number: "Number", yesno: "Yes or no", choice: "Choose from a list", link: "Link" };
const LIMITS = [
  ["overdueDays", "Overdue work is listed after", "days"],
  ["reviewHours", "A review is slow after", "hours"],
  ["reworkPercent", "Too much re-work from", "% of work handed in"],
  ["overloadPercent", "Too much planned above", "% of the time free"],
  ["dayMinutes", "Time for tasks in a working day", "minutes"],
  ["riskScore", "A high risk from score", "of 25"],
];

const Ticks = ({ items, value, onChange }) => (
  <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
    {items.map(({ key, label }) => (
      <label key={key} className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={value.includes(key)} onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((v) => v !== key))} /> {label}</label>
    ))}
  </div>
);

const FormEditor = ({ template, data, onClose }) => {
  const { data: options } = useOptions();
  const save = useSaveForm();
  const [key] = useState(newKey);
  const [form, setForm] = useState({
    name: "", code: "", purpose: "", frequency: "weekly", audience: "department", unit: "", positions: [], readers: [], sections: [], dueDays: 2, evidenceRequired: false, acknowledge: false, remind: true, isActive: true, changeNote: "",
    ...template, departments: (template.departments || []).map(idOf), fields: (template.fields || []).map((f) => ({ ...f, choices: (f.options || []).join(", ") })),
  });
  const put = (patch) => setForm((f) => ({ ...f, ...patch }));
  const set = (name) => (e) => put({ [name]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setField = (index, patch) => put({ fields: form.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)) });
  const problem = !form.name.trim() ? "Give it a name" : form.fields.some((f) => !f.label.trim()) ? "Write every question" : !form.sections.length && !form.fields.length ? "Choose a figure or write a question" : "";
  const submit = () =>
    save.mutateAsync({ ...form, id: template._id, clientKey: key, dueDays: Number(form.dueDays), fields: form.fields.map(({ choices, ...f }) => ({ ...f, options: choices.split(",").map((o) => o.trim()).filter(Boolean) })) }).then(onClose).catch(() => {});
  const positions = data.positions.map((p) => ({ key: p, label: p }));
  return (
    <Drawer isOpen onClose={onClose} width="max-w-2xl" title={template._id ? form.name || "Report form" : "New report form"} subtitle={template._id ? `Version ${template.version}. Reports already sent keep their own questions.` : ""} footer={<>{problem && <p className="mr-auto text-xs text-amber-700">{problem}</p>}<button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={save.isPending || Boolean(problem)} onClick={submit}>Save</button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
          <Field label="Name" required><input className={inputCls} maxLength={120} value={form.name} onChange={set("name")} /></Field>
          <Field label="Form number"><input className={inputCls} maxLength={40} placeholder="C-MG-04" value={form.code} onChange={set("code")} /></Field>
        </div>
        <Field label="What it is for"><input className={inputCls} maxLength={500} value={form.purpose} onChange={set("purpose")} /></Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="How often"><select className={inputCls} value={form.frequency} onChange={set("frequency")}>{Object.entries(FREQUENCY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Who writes it"><select className={inputCls} value={form.audience} onChange={set("audience")}>{Object.entries(AUDIENCE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Days to write it after the period ends"><input type="number" min="0" max="31" className={inputCls} value={form.dueDays} onChange={set("dueDays")} /></Field>
          <Field label="Business unit"><select className={inputCls} value={form.unit} onChange={set("unit")}><option value="">Both</option><option value="agency">Agency</option><option value="academy">Academy</option></select></Field>
        </div>
        {form.audience !== "company" && <Field label="Only these departments" hint="None ticked: all" group><Ticks items={(options?.departments || []).map((d) => ({ key: d._id, label: d.name }))} value={form.departments} onChange={(departments) => put({ departments })} /></Field>}
        {form.audience === "person" && <Field label="Only these positions" hint="None ticked: all" group><Ticks items={positions} value={form.positions} onChange={(p) => put({ positions: p })} /></Field>}
        <Field label="Figures the CRM fills in" hint="Money and fees are only shown to people whose role may see them in Accounts or Academy" group><Ticks items={data.sections} value={form.sections} onChange={(sections) => put({ sections })} /></Field>
        <Field label="Questions to answer" group>
          <div className="space-y-2">
            {form.fields.map((f, i) => (
              <div key={f.key || i} className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex gap-2"><input className={inputCls} aria-label={`Question ${i + 1}`} maxLength={200} value={f.label} onChange={(e) => setField(i, { label: e.target.value })} /><button type="button" className={btnSmall} aria-label="Remove question" onClick={() => put({ fields: form.fields.filter((_, j) => j !== i) })}><FiX /></button></div>
                <div className="flex flex-wrap items-center gap-3">
                  <select className={`${inputCls} !w-auto`} aria-label="Kind of answer" value={f.type} onChange={(e) => setField(i, { type: e.target.value })}>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} /> Has to be answered</label>
                </div>
                {f.type === "choice" && <input className={inputCls} aria-label="Answers to choose from" placeholder="Answers, with a comma between them" value={f.choices} onChange={(e) => setField(i, { choices: e.target.value })} />}
              </div>
            ))}
            <button type="button" className={btnSmall} onClick={() => put({ fields: [...form.fields, { key: "", label: "", type: "text", required: false, choices: "" }] })}><FiPlus /> Add a question</button>
          </div>
        </Field>
        <Field label="Positions that may read it after the review" hint="The writer, their head and management always can" group><Ticks items={positions} value={form.readers} onChange={(readers) => put({ readers })} /></Field>
        <div className="space-y-2 text-sm text-slate-700">
          {[["evidenceRequired", "A link as proof is needed"], ["acknowledge", "The writer confirms having read the review"], ["remind", "Remind people when it is due"], ["isActive", "In use"]].map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={form[k]} onChange={set(k)} /> {l}</label>)}
        </div>
        {template._id && <Field label="What changed"><input className={inputCls} maxLength={500} value={form.changeNote} onChange={set("changeNote")} /></Field>}
        {template.history?.length > 0 && <ul className="space-y-1 text-xs text-slate-500">{template.history.map((h) => <li key={h.version}>{`Version ${h.version + 1} by ${h.name}, ${stamp(h.at)}${h.note ? `: ${h.note}` : ""}`}</li>)}</ul>}
      </div>
    </Drawer>
  );
};

const Limits = ({ settings }) => {
  const save = useSaveSettings();
  const [form, setForm] = useState(settings);
  return (
    <Card title="Limits" subtitle="From when a figure is marked in the reports">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {LIMITS.map(([key, label, unit]) => <Field key={key} label={label} hint={unit}><input type="number" className={inputCls} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} /></Field>)}
      </div>
      <button className={`${btnPrimary} mt-3`} disabled={save.isPending} onClick={() => save.mutateAsync(Object.fromEntries(LIMITS.map(([key]) => [key, form[key]]))).catch(() => {})}>Save limits</button>
    </Card>
  );
};

/** The report forms and limits. Management only. */
const Forms = () => {
  const { data, isLoading, isError, error, refetch } = useForms();
  const [editing, setEditing] = useState(null);
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <div className="space-y-4">
      <Card title="Report forms" subtitle="What each report asks for, and who writes it" actions={<button className={btnSmall} onClick={() => setEditing({})}><FiPlus /> New form</button>}>
        <ul className="divide-y divide-slate-100">
          {data.templates.map((t) => (
            <li key={t._id}>
              <button type="button" className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50" onClick={() => setEditing(t)}>
                <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{t.name}</span><span className="block text-xs text-slate-500">{[t.code, FREQUENCY[t.frequency], AUDIENCE[t.audience].replace(" chosen below", ""), `version ${t.version}`].filter(Boolean).join(" · ")}</span></span>
                {!t.isActive && <span className="text-xs text-slate-500">Off</span>}
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Limits settings={data.settings} />
      {editing && <FormEditor template={editing} data={data} onClose={() => setEditing(null)} />}
    </div>
  );
};

export default Forms;
