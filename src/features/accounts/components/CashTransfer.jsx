import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiArrowDownLeft, FiArrowUpRight } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useDeleteCashTransfer, useSaveCashTransfer } from "../hooks/useAccounts";
import { fmtDate, fmtMoney, toInputDate } from "../utils/format";
import { ConfirmModal, Drawer, Field, btnGhost, btnPrimary, inputCls } from "./ui";
import { DivisionSelect } from "./Division";

const TYPES = [
  { value: "cash_to_bank", label: "Cash to bank", hint: "Cash you paid into the bank (deposit). Cash goes down, the bank goes up." },
  { value: "bank_to_cash", label: "Bank to cash", hint: "Cash you took out of the bank (withdrawal). The bank goes down, cash goes up." },
];

const blank = (type, division) => ({ type, amount: "", date: toInputDate(new Date()), division: division || "agency", reference: "", notes: "" });

/**
 * Record money moved between cash and the bank, or edit it. `row` is its line in either
 * book; without one a new transfer of `type` is started.
 */
export const TransferDrawer = ({ isOpen, onClose, row, type = "cash_to_bank", division }) => {
  const { symbol, permissions } = useAccountsContext();
  const save = useSaveCashTransfer();
  // Set at once, unlike isPending: a double click must not record the money twice
  const saving = useRef(false);
  const [form, setForm] = useState(() => blank(type, division));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      row
        ? { type: row.ref.type, amount: String(row.ref.amount), date: toInputDate(row.date), division: row.division, reference: row.ref.reference, notes: row.ref.notes }
        : blank(type, division)
    );
  }, [isOpen, row, type, division]);

  const submit = (e) => {
    e?.preventDefault();
    if (saving.current) return;
    if (!(Number(form.amount) > 0)) return toast.error("Enter an amount greater than zero");
    if (!form.date) return toast.error("Choose the date");
    // A failure is shown by the mutation itself; the form stays open to try again
    saving.current = true;
    save
      .mutateAsync({ id: row?.ref.id, data: { ...form, amount: Number(form.amount) } })
      .then(onClose)
      .catch(() => {})
      .finally(() => { saving.current = false; });
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-md"
      title={row ? "Edit transfer" : TYPES.find((t) => t.value === form.type)?.label}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={submit} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Direction">
          {TYPES.map((t) => (
            <button key={t.value} type="button" aria-pressed={form.type === t.value} onClick={() => set({ type: t.value })} className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${form.type === t.value ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}>{t.label}</button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{TYPES.find((t) => t.value === form.type)?.hint} It is not income or an expense, so profit does not change.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{symbol}</span>
              <input type="number" min="0" step="any" className={`${inputCls} !pl-7`} value={form.amount} onChange={(e) => set({ amount: e.target.value })} autoFocus />
            </div>
          </Field>
          <Field label="Date" required><input type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        </div>
        <Field label="Department" hint="Whose cash and bank balance it changes"><DivisionSelect value={form.division} onChange={(next) => set({ division: next })} /></Field>
        <Field label="Reference" hint="Deposit slip, cheque or ATM number"><input className={inputCls} maxLength={200} value={form.reference} onChange={(e) => set({ reference: e.target.value })} /></Field>
        <Field label="Notes"><textarea rows={2} maxLength={1000} className={inputCls} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
        <p className="text-xs text-slate-500 rounded-lg bg-slate-50 px-3 py-2">
          Is the owner taking it for personal use, or putting in their own money? Record that under{" "}
          {permissions.capitalView ? <Link className="font-semibold text-[#3F8CFF]" to="/accounts/capital">Owner&apos;s Capital</Link> : "Owner's Capital"} instead. It shows in these statements too.
        </p>
        <button type="submit" className="hidden" />
      </form>
    </Drawer>
  );
};

export const DeleteTransferModal = ({ row, onClose }) => {
  const { symbol } = useAccountsContext();
  const remove = useDeleteCashTransfer();
  return (
    <ConfirmModal
      isOpen={!!row}
      onClose={onClose}
      title="Delete this transfer?"
      message={row ? `${row.particulars}, ${fmtMoney(row.ref.amount, symbol)} on ${fmtDate(row.date)}, will be removed from both the cash and the bank statement.` : ""}
      confirmLabel="Delete"
      danger
      busy={remove.isPending}
      onConfirm={() => remove.mutateAsync(row.ref.id).then(onClose).catch(() => {})}
    />
  );
};

/** "Bank to cash" and "Cash to bank", for whoever may record them. */
export const TransferButtons = ({ division }) => {
  const { permissions } = useAccountsContext();
  const [drawer, setDrawer] = useState({ open: false, type: "cash_to_bank" });
  if (!permissions.cashBankCreate) return null;
  return (
    <>
      <button className={btnGhost} onClick={() => setDrawer({ open: true, type: "bank_to_cash" })}><FiArrowUpRight /> Bank to cash</button>
      <button className={btnPrimary} onClick={() => setDrawer({ open: true, type: "cash_to_bank" })}><FiArrowDownLeft /> Cash to bank</button>
      <TransferDrawer isOpen={drawer.open} type={drawer.type} division={division} onClose={() => setDrawer((d) => ({ ...d, open: false }))} />
    </>
  );
};
