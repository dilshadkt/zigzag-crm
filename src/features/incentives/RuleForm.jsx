import React, { useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls } from "../accounts/components/ui";
import { UNITS, thisMonth } from "../kpi/utils";
import { useSaveRule } from "./api";

const EMPTY = { name: "", note: "", trigger: "receipt", kind: "percent", amount: "", percent: "", tiers: [], capSale: "", capMonth: "", milestone: 0, excludeTax: true, reverseOnCancel: true, division: "", feePlan: "", service: "", courses: [], projects: [], positions: [], employees: [] };

/** Pick several from a list: chosen ones as chips, the rest in a select. */
const Pick = ({ label, hint, options, value, onChange, empty = "All" }) => {
  const name = (id) => options.find((o) => o._id === id)?.name || "Removed";
  return (
    <Field label={label} hint={hint} group>
      <select className={inputCls} aria-label={label} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
        <option value="">{value.length ? "Add another" : empty}</option>
        {options.filter((o) => !value.includes(o._id)).map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
      </select>
      {value.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{value.map((id) => <button type="button" key={id} className={btnSmall} onClick={() => onChange(value.filter((v) => v !== id))} aria-label={`Remove ${name(id)}`}>{name(id)} <FiX /></button>)}</div>}
    </Field>
  );
};

const RuleForm = ({ rule, setup, onClose }) => {
  const { options } = setup;
  const [form, setForm] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(rule || {}).map(([k, v]) => [k, v ?? ""])), effectiveFrom: rule && rule.status !== "approved" ? rule.effectiveFrom : thisMonth() }));
  const save = useSaveRule();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const input = (key, extra = {}) => <input type="number" min="0" step="any" className={inputCls} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} {...extra} />;
  const tier = (i, patch) => set({ tiers: form.tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const list = (key) => (value) => set({ [key]: value });
  const send = () => save.mutate({ id: rule?._id, data: { ...form, tiers: form.kind === "tiers" ? form.tiers : [], updatedAt: rule?.updatedAt } }, { onSuccess: onClose });
  return (
    <Drawer isOpen onClose={onClose} width="max-w-2xl" title={rule ? "Change rule" : "New commission rule"} subtitle={rule?.status === "approved" ? "Makes a new version. Approved months keep the old one." : "A draft. An admin approves it before it counts."}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!form.name.trim() || save.isPending} onClick={send}>Save draft</button></>}>
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Name" required><input className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Starts from" required><input type="month" className={inputCls} value={form.effectiveFrom} onChange={(e) => set({ effectiveFrom: e.target.value })} /></Field>
          <Field label="Earned" hint={form.trigger === "closing" ? "Later instalments earn nothing more" : "Only payments the accountant marked as cleared"}><select className={inputCls} value={form.trigger} onChange={(e) => set({ trigger: e.target.value })}><option value="receipt">On each payment received</option><option value="closing">Once for each closing</option></select></Field>
          <Field label="Worked out as"><select className={inputCls} value={form.kind} onChange={(e) => set({ kind: e.target.value, tiers: form.tiers.length ? form.tiers : [{ upTo: "", percent: "" }] })}><option value="fixed">Fixed amount</option><option value="percent">Percentage</option><option value="tiers">Slabs</option></select></Field>
          {form.kind === "fixed" && <Field label="Amount (₹)" required>{input("amount")}</Field>}
          {form.kind === "percent" && <Field label="Percentage" required>{input("percent", { max: 100 })}</Field>}
        </div>
        {form.kind === "tiers" && (
          <Field label="Slabs of the person's month" group hint="Each slab's percentage applies only to the money inside it. Leave the last limit empty for everything above.">
            {form.tiers.map((t, i) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <input type="number" min="0" placeholder="Up to ₹" aria-label={`Slab ${i + 1} up to`} className={inputCls} value={t.upTo ?? ""} onChange={(e) => tier(i, { upTo: e.target.value })} />
                <input type="number" min="0" max="100" step="any" placeholder="%" aria-label={`Slab ${i + 1} percentage`} className={`${inputCls} !w-28`} value={t.percent ?? ""} onChange={(e) => tier(i, { percent: e.target.value })} />
                <button type="button" className={`${btnSmall} !px-2`} aria-label={`Remove slab ${i + 1}`} onClick={() => set({ tiers: form.tiers.filter((_, j) => j !== i) })}><FiX /></button>
              </div>
            ))}
            <button type="button" className={btnSmall} onClick={() => set({ tiers: [...form.tiers, { upTo: "", percent: "" }] })}><FiPlus /> Add slab</button>
          </Field>
        )}
        <h3 className="text-sm font-bold text-slate-800 pt-2">Who it is for</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <Pick empty="Choose" label="Roles" options={options.positions.map((p) => ({ _id: p, name: p }))} value={form.positions} onChange={list("positions")} hint="Choose at least one role or person" />
          <Pick empty="Choose" label="People" options={options.employees} value={form.employees} onChange={list("employees")} hint="A rule for a person beats a rule for their role" />
        </div>
        <h3 className="text-sm font-bold text-slate-800 pt-2">Which sales</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Business unit"><select className={inputCls} value={form.division} onChange={(e) => set({ division: e.target.value })}>{Object.entries(UNITS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Fee plan" hint="Course fees only"><select className={inputCls} value={form.feePlan} onChange={(e) => set({ feePlan: e.target.value })}><option value="">Any</option><option value="full">Paid in full</option><option value="instalments">Instalments</option></select></Field>
          <Pick label="Courses" options={options.courses} value={form.courses} onChange={list("courses")} />
          <Pick label="Clients" options={options.projects} value={form.projects} onChange={list("projects")} />
          <Field label="Service" hint="Words in the invoice line or course name"><input className={inputCls} value={form.service} onChange={(e) => set({ service: e.target.value })} /></Field>
        </div>
        <h3 className="text-sm font-bold text-slate-800 pt-2">Limits</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Collected first (%)" hint="Of the sale, before it is earned. 0: from the first payment">{input("milestone", { max: 100 })}</Field>
          <Field label="Most for one sale (₹)" hint="Empty: no limit">{input("capSale")}</Field>
          <Field label="Most in a month (₹)" hint="For one person">{input("capMonth")}</Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.excludeTax} onChange={(e) => set({ excludeTax: e.target.checked })} /> Leave GST out of the amount it is counted on</label>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.reverseOnCancel} onChange={(e) => set({ reverseOnCancel: e.target.checked })} /> Take it back when the student drops out or the invoice is voided</label>
        <Field label="Note"><textarea rows={2} className={inputCls} value={form.note} onChange={(e) => set({ note: e.target.value })} /></Field>
      </div>
    </Drawer>
  );
};

export default RuleForm;
