import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useAccountsContext } from "../context";
import { useCreateOtherIncome, useUpdateOtherIncome } from "../hooks/useAccounts";
import { PAYMENT_METHODS, toInputDate } from "../utils/format";
import { Drawer, Field, btnGhost, btnPrimary, inputCls, selectCls } from "./ui";
import { DivisionSelect } from "./Division";
import SuggestInput from "./SuggestInput";

const blank = () => ({
  category: "",
  description: "",
  source: "",
  amount: "",
  date: toInputDate(new Date()),
  method: "bank_transfer",
  division: "agency",
  reference: "",
  notes: "",
});

/** Record, or edit, one piece of other income. `categories` are offered as suggestions. */
const OtherIncomeDrawer = ({ isOpen, onClose, entry, categories = [] }) => {
  const { symbol } = useAccountsContext();
  const create = useCreateOtherIncome();
  const update = useUpdateOtherIncome();
  const [form, setForm] = useState(blank());
  const editing = Boolean(entry);

  useEffect(() => {
    if (!isOpen) return;
    setForm(entry ? { ...blank(), ...entry, amount: String(entry.amount), date: toInputDate(entry.date) } : blank());
  }, [isOpen, entry]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const busy = create.isPending || update.isPending;

  const submit = async (e) => {
    e?.preventDefault();
    if (busy) return;
    if (!form.category.trim()) return toast.error("Choose or enter the category");
    if (!form.description.trim()) return toast.error("Enter what the income is for");
    if (!(Number(form.amount) > 0)) return toast.error("Enter an amount greater than zero");
    const data = {
      category: form.category,
      description: form.description,
      source: form.source,
      amount: Number(form.amount),
      date: form.date,
      method: form.method,
      division: form.division,
      reference: form.reference,
      notes: form.notes,
    };
    try {
      if (editing) await update.mutateAsync({ id: entry._id, data });
      else await create.mutateAsync(data);
      onClose();
    } catch {
      // the mutation hook already showed the error
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-md"
      title={editing ? "Edit other income" : "Record other income"}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save"}</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <p className="text-xs text-slate-500">Money earned that is not a sale: interest, commission, rent received, a scrap sale. It counts as income in profit on the date received, and shows in the cash or bank book. Sales bills go under Invoices; the owner&apos;s own money goes under Owner&apos;s Capital.</p>
        <Field label="Category" required hint="Pick one or type a new category">
          <SuggestInput value={form.category} onChange={(category) => set({ category })} onPick={(s) => set({ category: s.label })} suggestions={categories.map((label) => ({ label }))} placeholder="e.g. Interest" maxShown={10} />
        </Field>
        <Field label="What is it for?" required>
          <input className={inputCls} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Fixed deposit interest, Q2" />
        </Field>
        <Field label="Received from"><input className={inputCls} value={form.source} onChange={(e) => set({ source: e.target.value })} placeholder="Bank, tenant, company…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{symbol}</span>
              <input type="number" min="0" step="any" className={`${inputCls} !pl-7`} value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
            </div>
          </Field>
          <Field label="Date received"><input type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label="Method" hint="Decides whether it is in the cash or the bank book">
            <select className={selectCls} value={form.method} onChange={(e) => set({ method: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
          <Field label="Department"><DivisionSelect value={form.division} onChange={(division) => set({ division })} /></Field>
        </div>
        <Field label="Reference / UTR"><input className={inputCls} value={form.reference} onChange={(e) => set({ reference: e.target.value })} /></Field>
        <Field label="Notes"><textarea rows={2} className={inputCls} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Drawer>
  );
};

export default OtherIncomeDrawer;
