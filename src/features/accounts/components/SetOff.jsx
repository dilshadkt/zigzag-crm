import React, { useEffect, useMemo, useState } from "react";
import Modal from "../../../components/shared/modal";
import { useAccountsContext } from "../context";
import {
  useAccountClients,
  useAddSetOff,
  useClientLookup,
  usePartyLink,
  useSetOffBills,
  useSetOffInvoices,
  useSetPartyLink,
} from "../hooks/useAccounts";
import { fmtDate, fmtMoney, kindNoun, toInputDate } from "../utils/format";
import { Field, Spinner, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "./ui";

/*
 * Set-off: when the same person is a client and someone the company pays, a
 * purchase or expense bill of theirs can be taken off what they owe on a sales
 * invoice. No money moves: the invoice's balance goes down and the bill counts
 * as paid. "Same person" is the bill's party being the client, or a vendor or
 * staff member linked to the client (SamePersonField).
 */

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Sets a bill off against an invoice. Opened from an invoice (`invoice`: pick
 * one of the same person's bills) or from a bill (`expense` + `balanceDue`:
 * pick one of their open invoices).
 */
export const SetOffModal = ({ isOpen, onClose, invoice, expense, balanceDue = 0 }) => {
  const { symbol } = useAccountsContext();
  const fromInvoice = Boolean(invoice);
  const billsQ = useSetOffBills(fromInvoice ? invoice._id : null, isOpen);
  const invoicesQ = useSetOffInvoices(!fromInvoice ? expense?._id : null, isOpen);
  const q = fromInvoice ? billsQ : invoicesQ;
  const add = useAddSetOff();
  const [picked, setPicked] = useState(null);
  const [form, setForm] = useState({ amount: "", date: toInputDate(new Date()), notes: "" });

  useEffect(() => {
    if (!isOpen) setPicked(null);
  }, [isOpen]);

  const rows = fromInvoice ? q.data?.bills || [] : q.data?.invoices || [];
  // The most that fits both: what is left on the bill and on the invoice
  const roomFor = (row) =>
    fromInvoice ? Math.min(row.room, invoice.balance) : Math.min(row.balance, balanceDue);

  const choose = (row) => {
    setPicked(row);
    setForm({ amount: String(round2(roomFor(row))), date: toInputDate(new Date()), notes: "" });
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (!picked || add.isPending) return;
    try {
      await add.mutateAsync({
        id: fromInvoice ? invoice._id : picked._id,
        data: { expense: fromInvoice ? picked._id : expense._id, amount: Number(form.amount), date: form.date, notes: form.notes },
      });
      onClose();
    } catch {
      // the mutation hook already showed the error
    }
  };

  const currency = invoice?.currencySymbol || symbol;
  const max = picked ? round2(roomFor(picked)) : 0;
  const amount = Number(form.amount);
  const amountError = picked && (!(amount > 0) ? "Enter an amount" : amount > max + 0.009 ? `No more than ${fmtMoney(max, currency)}` : "");

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={fromInvoice ? "Set off their bill" : "Set off against a sales invoice"} maxWidth="sm:max-w-xl">
      <div className="pt-3 space-y-3">
        <p className="text-sm text-slate-600">
          {fromInvoice
            ? <>Take a purchase or expense bill from the same person off what they owe on <strong>{invoice.number}</strong>. No money moves: the invoice balance goes down and the bill counts as paid.</>
            : <>Take this bill off what the same person owes on one of their sales invoices. No money moves: the invoice balance goes down and the bill counts as paid.</>}
        </p>
        {fromInvoice && q.data?.samePeople?.length > 0 && (
          <p className="text-xs text-slate-500">Same person as this client: {q.data.samePeople.map((p) => `${p.name} (${p.type === "staff" ? "staff" : "vendor"})`).join(", ")}.</p>
        )}
        {!fromInvoice && q.data?.client && <p className="text-xs text-slate-500">Same person as client <strong>{q.data.client.name}</strong>.</p>}

        {q.isLoading ? (
          <Spinner />
        ) : q.isError ? (
          <p className="text-sm text-red-600" role="alert">{q.error?.response?.data?.message || "Could not load the list."}</p>
        ) : rows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            {fromInvoice
              ? "No unpaid purchase or expense bill from this client. If they are also one of your vendors or staff, open that vendor or staff member under Parties and set “Same person as client” first."
              : q.data?.client
                ? `${q.data.client.name} has no sent invoice with a balance left.`
                : "This bill's vendor or staff member isn't linked to a client. Open them under Parties and set “Same person as client” first."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 max-h-[40vh] overflow-y-auto" aria-label={fromInvoice ? "Bills that can be set off" : "Invoices this bill can be set off against"}>
            {rows.map((r) => (
              <li key={r._id} className={`flex items-center justify-between gap-3 px-3 py-2.5 ${picked?._id === r._id ? "bg-blue-50/60" : ""}`}>
                <div className="min-w-0">
                  {fromInvoice ? (
                    <>
                      <p className="text-sm font-semibold text-slate-800 truncate">{r.description}</p>
                      <p className="text-xs text-slate-500">{[kindNoun(r), r.party, r.billNumber, fmtDate(r.date)].filter(Boolean).join(" · ")}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-slate-800">{r.number}</p>
                      <p className="text-xs text-slate-500">{[r.client, fmtDate(r.issueDate), `total ${fmtMoney(r.payable, r.currencySymbol || symbol)}`].join(" · ")}</p>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-right">
                    <span className="block text-sm font-semibold text-slate-800 tabular-nums">{fmtMoney(fromInvoice ? r.room : r.balance, currency)}</span>
                    <span className="block text-[11px] text-slate-400">{fromInvoice ? "unpaid" : "balance"}</span>
                  </span>
                  <button type="button" className={btnSmall} onClick={() => choose(r)} aria-label={`Choose ${fromInvoice ? r.description : r.number}`}>{picked?._id === r._id ? "Chosen" : "Choose"}</button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {picked && (
          <form onSubmit={submit} className="rounded-xl border border-slate-100 p-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount to set off" error={amountError} hint={`Up to ${fmtMoney(max, currency)}`}>
                <input type="number" min="0" step="0.01" className={inputCls} value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
              </Field>
              <Field label="Date">
                <input type="date" className={inputCls} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              </Field>
            </div>
            <Field label="Note">
              <input className={inputCls} value={form.notes} placeholder="Optional" onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
              <button type="submit" className={btnPrimary} disabled={add.isPending || Boolean(amountError)}>{add.isPending ? "Saving…" : "Set off"}</button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};

/** Clients (projects and clients without one) as select options: "client:<id>" / "account:<id>". */
const useClientOptions = (enabled) => {
  const { data: clients } = useClientLookup(enabled);
  const { data: others } = useAccountClients(undefined, enabled);
  return useMemo(
    () =>
      [
        ...(clients?.clients || []).map((c) => ({ value: `client:${c._id}`, label: c.name })),
        ...(others?.clients || []).filter((c) => !c.project).map((c) => ({ value: `account:${c._id}`, label: c.name })),
      ].sort((a, b) => a.label.localeCompare(b.label)),
    [clients, others]
  );
};

const linkValue = (link) => (link?.project ? `client:${link.project}` : link?.accountClient ? `account:${link.accountClient}` : "");

/**
 * "Same person as client": links a vendor or staff member to the client they also
 * are, so their bills can be set off against that client's invoices.
 * who: { vendor } or { staff }.
 */
export const SamePersonField = ({ who, canEdit, className = "" }) => {
  const { data, isLoading } = usePartyLink(who);
  const save = useSetPartyLink();
  const options = useClientOptions(canEdit);
  const current = linkValue(data?.link);
  const [value, setValue] = useState("");
  useEffect(() => setValue(current), [current]);

  if (isLoading) return null;
  if (!canEdit) {
    return data?.link ? <p className={`text-xs text-slate-500 ${className}`}>Same person as client <strong>{data.link.clientName}</strong></p> : null;
  }
  const apply = () => {
    const [type, id] = value ? value.split(":") : [];
    save.mutate({ ...who, ...(type === "client" ? { project: id } : type === "account" ? { accountClient: id } : {}) });
  };
  return (
    <div className={className}>
      <Field label="Same person as client" hint="Their purchase and expense bills can then be set off against that client's sales invoices.">
        <div className="flex gap-2">
          <select className={selectCls} value={value} onChange={(e) => setValue(e.target.value)} aria-label="Same person as client">
            <option value="">Not a client</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button type="button" className={btnSmall} disabled={value === current || save.isPending} onClick={apply}>Save</button>
        </div>
      </Field>
    </div>
  );
};
