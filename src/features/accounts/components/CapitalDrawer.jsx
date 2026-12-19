import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useAccountsContext } from "../context";
import { useCreateCapital, useUpdateCapital } from "../hooks/useAccounts";
import { CAPITAL_TYPES, PAYMENT_METHODS, toInputDate } from "../utils/format";
import { Drawer, Field, btnGhost, btnPrimary, inputCls, selectCls } from "./ui";
import { DivisionSelect } from "./Division";
import SuggestInput from "./SuggestInput";

const blank = (type, owner) => ({
  owner: owner || "",
  type: type || "introduced",
  amount: "",
  date: toInputDate(new Date()),
  method: "bank_transfer",
  division: "agency",
  reference: "",
  notes: "",
});

/**
 * Record, or edit, one entry of the owner's capital.
 *   type  - which kind to start on when adding
 *   owner - the owner to start on; `owners` (names) are offered as suggestions
 */
const CapitalDrawer = ({ isOpen, onClose, entry, type, owner, owners = [] }) => {
  const { symbol } = useAccountsContext();
  const create = useCreateCapital();
  const update = useUpdateCapital();
  const [form, setForm] = useState(blank());
  const editing = Boolean(entry);

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      entry
        ? { ...blank(), ...entry, amount: String(entry.amount), date: toInputDate(entry.date) }
        : { ...blank(type, owner || (owners.length === 1 ? owners[0] : "")) }
    );
    // `owners` is rebuilt on every refresh; the entry and what was asked for are what matter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, entry?._id, type, owner]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const busy = create.isPending || update.isPending;
  const kind = CAPITAL_TYPES.find((t) => t.value === form.type);

  const submit = async (e) => {
    e?.preventDefault();
    if (busy) return;
    if (!form.owner.trim()) return toast.error("Enter the owner's name");
    if (!(Number(form.amount) > 0)) return toast.error("Enter an amount greater than zero");
    const data = {
      owner: form.owner,
      type: form.type,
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
      title={editing ? "Edit capital entry" : kind?.label || "Owner's capital"}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save"}</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Kind of entry">
          {CAPITAL_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => set({ type: t.value })}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${form.type === t.value ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}
            >
              {t.short}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {kind?.hint} It is not {kind?.direction === "in" ? "income" : "an expense"}, so it stays out of profit; it does show in the cash and bank books.
        </p>

        <Field label="Owner" required hint={owners.length ? "Pick an existing owner or type a new name" : "Whose capital this is. Add each partner by name"}>
          <SuggestInput value={form.owner} onChange={(owner) => set({ owner })} onPick={(s) => set({ owner: s.label })} suggestions={owners.map((name) => ({ label: name }))} placeholder="Owner's name" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{symbol}</span>
              <input type="number" min="0" step="any" className={`${inputCls} !pl-7`} value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
            </div>
          </Field>
          <Field label="Date"><input type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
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

export default CapitalDrawer;
