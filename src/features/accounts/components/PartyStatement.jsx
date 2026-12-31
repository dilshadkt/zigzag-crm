import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiArrowDownLeft, FiArrowUpRight, FiDownload, FiEdit2, FiExternalLink, FiFileText, FiPlus, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { canExpense } from "../permissions";
import { useDeleteExpense, useDeletePayment, useExpense, usePartyStatement, useRemovePayment, useSetPartyOpening } from "../hooks/useAccounts";
import { EXPENSE_STATUS, INVOICE_STATUS, downloadCsv, errorMessage, fmtDate, fmtMoney, kindNoun, methodLabel, toInputDate } from "../utils/format";
import { PartyBalanceBanner, balanceKind } from "./PartyBalance";
import { ConfirmModal, Drawer, EmptyState, ErrorState, Field, Spinner, StatusBadge, Table, btnGhost, btnPrimary, inputCls, selectCls } from "./ui";
import { BillsChip } from "./Bills";
import { PaymentDrawer, paymentPurpose } from "../pages/Payments";
import { ExpenseDrawer } from "../pages/Expenses";

const iconBtn = "w-7 h-7 rounded-lg flex items-center justify-center";
const editCls = `${iconBtn} text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50`;
const deleteCls = `${iconBtn} text-slate-300 hover:text-red-500 hover:bg-red-50`;

const methodBits = (p) => [methodLabel(p.method), p.reference, p.receiptNumber].filter(Boolean).join(" · ");
const billName = (e) => (e ? `${e.description}${e.billNumber ? ` (${e.billNumber})` : ""}` : "a bill");

/** What a line is, in words: { title, detail } */
const describe = (l) => {
  switch (l.type) {
    case "opening":
      return { title: "Opening balance", detail: l.opening?.notes || "Carried over from before these records" };
    case "invoice":
      return {
        title: `Invoice ${l.invoice.number}`,
        detail: [l.invoice.dueDate && `Due ${fmtDate(l.invoice.dueDate)}`, l.invoice.tds > 0 && `after TDS ${fmtMoney(l.invoice.tds, l.invoice.currencySymbol)}`].filter(Boolean).join(" · "),
        status: <StatusBadge status={l.invoice.status} map={INVOICE_STATUS} />,
      };
    case "invoice_payment":
      return { title: "Payment received", detail: [`On invoice ${l.invoice.number}`, methodBits(l.payment)].filter(Boolean).join(" · ") };
    case "invoice_setoff":
      return { title: "Bill set off", detail: `${billName(l.expense)} taken off invoice ${l.invoice.number}` };
    case "payment_in":
      return {
        title: "Money received",
        detail: [l.counted ? "Not on an invoice" : `On invoice ${l.payment.invoice?.number || ""} (no longer counted)`, methodBits(l.payment), l.payment.notes].filter(Boolean).join(" · "),
      };
    case "payment_out":
      return { title: "Money paid", detail: [paymentPurpose(l.payment), methodBits(l.payment), l.payment.notes].filter(Boolean).join(" · ") };
    case "payment_elsewhere":
      return { title: "Applied to another party's bill", detail: "Part of the payment above went to a bill recorded under someone else" };
    case "bill":
      return {
        title: `${kindNoun(l.expense)}: ${l.expense.description}`,
        detail: [l.expense.billNumber && `Bill ${l.expense.billNumber}`, l.expense.category, !l.counted && "Not counted until approved"].filter(Boolean).join(" · "),
        status: <StatusBadge status={l.expense.status} map={EXPENSE_STATUS} />,
      };
    case "bill_setoff":
      return { title: "Bill set off", detail: `${billName(l.expense)} taken off invoice ${l.invoice?.number || ""}` };
    case "bill_marked_paid":
      return { title: "Marked as paid", detail: `${billName(l.expense)}: the part no payment here covers` };
    case "bill_paid_elsewhere":
      return { title: "Paid by another party's payment", detail: billName(l.expense) };
    case "adjustment":
      return { title: "Adjustment", detail: l.invoice ? `Difference on invoice ${l.invoice.number}` : `Difference on ${billName(l.expense)}` };
    default:
      return { title: l.type, detail: "" };
  }
};

/** Signed running balance, as "₹X to receive" / "₹X to pay". */
const BalanceText = ({ value, symbol, muted }) => {
  const kind = balanceKind(value);
  if (kind === "settled") return <span className="text-slate-400 tabular-nums">{fmtMoney(0, symbol)}</span>;
  return (
    <span className={`tabular-nums whitespace-nowrap ${muted ? "text-slate-400" : kind === "receivable" ? "text-emerald-600" : "text-red-600"}`}>
      {fmtMoney(Math.abs(value), symbol)}
      <span className="ml-1 text-[10px] font-semibold uppercase">{kind === "receivable" ? "Dr" : "Cr"}</span>
    </span>
  );
};

/** Add, change or remove the balance carried over from the old books. */
const OpeningDrawer = ({ isOpen, onClose, party, opening, noun }) => {
  const save = useSetPartyOpening();
  const [form, setForm] = useState({ side: "receivable", amount: "", date: "", notes: "" });
  useEffect(() => {
    if (!isOpen) return;
    setForm(
      opening
        ? { side: opening.amount >= 0 ? "receivable" : "payable", amount: String(Math.abs(opening.amount)), date: toInputDate(opening.date), notes: opening.notes || "" }
        : { side: noun === "vendor" ? "payable" : "receivable", amount: "", date: toInputDate(new Date()), notes: "" }
    );
  }, [isOpen, opening, noun]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const send = (amount) =>
    save.mutateAsync({ ...party, data: { amount, date: form.date, notes: form.notes } }).then(onClose).catch(() => {});

  const submit = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!(amount > 0)) return toast.error("Enter an amount above zero");
    if (!form.date) return toast.error("Enter the date");
    send(form.side === "receivable" ? amount : -amount);
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-md"
      title={opening ? "Edit opening balance" : "Add opening balance"}
      subtitle="What was owed before these records started. No money moves: cash, bank and profit do not change."
      footer={
        <>
          {opening && <button type="button" className={`${btnGhost} !text-red-600 mr-auto`} disabled={save.isPending} onClick={() => send(0)}>Remove</button>}
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="submit" form="opening-form" className={btnPrimary} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</button>
        </>
      }
    >
      <form id="opening-form" onSubmit={submit} className="space-y-3">
        <Field label="Who owed whom" required>
          <select className={selectCls} value={form.side} onChange={(e) => set({ side: e.target.value })}>
            <option value="receivable">They owed you (receivable)</option>
            <option value="payable">You owed them (payable)</option>
          </select>
        </Field>
        <Field label="Amount" required>
          <input type="number" min="0" step="any" className={inputCls} value={form.amount} onChange={(e) => set({ amount: e.target.value })} autoFocus />
        </Field>
        <Field label="As of" hint="The day the balance stood at this amount, usually the day before your first record here" required>
          <input type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Notes">
          <textarea className={inputCls} rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Balance from the old ledger" />
        </Field>
        <p className="text-xs text-slate-500">A payment recorded with no invoice or bill settles it.</p>
      </form>
    </Drawer>
  );
};

/**
 * Everything with one party in one place: opening balance, invoices, bills,
 * payments and set-offs, oldest first, with a running balance. Each line opens
 * the record it came from, to change or delete it.
 *   party       { type: "vendor" | "project" | "accountClient", id }
 *   partyValue  the party as the payment drawer's select holds it
 */
const PartyStatement = ({ party, partyValue, name = "party" }) => {
  const navigate = useNavigate();
  const { permissions, symbol } = useAccountsContext();
  const { data, isLoading, isError, error, refetch } = usePartyStatement(party);
  const removePayment = useDeletePayment();
  const removeInvoicePayment = useRemovePayment();
  const removeExpense = useDeleteExpense();
  const [openingOpen, setOpeningOpen] = useState(false);
  const [recording, setRecording] = useState(null); // "in" | "out"
  const [editingPayment, setEditingPayment] = useState(null);
  const [billId, setBillId] = useState(null);
  const [toDelete, setToDelete] = useState(null); // a line
  const billQuery = useExpense(billId);
  // Kept stable: the drawer refills its form whenever this object changes
  const billData = billQuery.data;
  const editingBill = useMemo(
    () => (billId && billData?.expense?._id === billId ? { ...billData.expense, linkedPaid: billData.linkedPaid } : null),
    [billId, billData]
  );

  useEffect(() => {
    if (billQuery.isError) {
      toast.error(errorMessage(billQuery.error));
      setBillId(null);
    }
  }, [billQuery.isError, billQuery.error]);

  const noun = party.type === "vendor" ? "vendor" : "client";
  const canOpening = party.type === "vendor" ? permissions.vendorsEdit : permissions.clientsEdit;

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const { lines, balance, opening, totals } = data;

  // What each line can do, given who is looking
  const can = (l) => {
    const p = l.payment;
    const e = l.expense;
    return {
      openInvoice: Boolean(l.invoice?._id) && permissions.invoicesView,
      editInvoice: l.type === "invoice" && permissions.invoicesEdit,
      editPayment: Boolean(p) && l.type !== "payment_elsewhere" && (p.source === "invoice" ? permissions.invoicesEdit || permissions.paymentsEdit : permissions.paymentsEdit),
      deletePayment: Boolean(p) && l.type !== "payment_elsewhere" && (p.source === "invoice" ? permissions.invoicesEdit : permissions.paymentsDelete),
      editBill: Boolean(e?._id) && canExpense(permissions, e.kind, "Edit"),
      deleteBill: l.type === "bill" && canExpense(permissions, e.kind, "Delete"),
      editOpening: l.type === "opening" && canOpening,
    };
  };

  // Clicking a line opens what it came from
  const open = (l) => {
    const c = can(l);
    if (c.editOpening) setOpeningOpen(true);
    else if (c.editPayment) setEditingPayment(l.payment);
    else if (l.expense?._id && c.editBill) setBillId(l.expense._id);
    else if (c.openInvoice) navigate(`/accounts/invoices/${l.invoice._id}`);
  };

  const confirmDelete = () => {
    const l = toDelete;
    const done = () => setToDelete(null);
    if (l.type === "bill") return removeExpense.mutateAsync(l.expense._id).then(done).catch(done);
    if (l.payment.source === "invoice") return removeInvoicePayment.mutateAsync({ id: l.invoice._id, paymentId: l.payment._id }).then(done).catch(done);
    return removePayment.mutateAsync(l.payment._id).then(done).catch(done);
  };

  const exportCsv = () =>
    downloadCsv(`statement-${name.replace(/[^\w-]+/g, "-")}.csv`, [
      ["Date", "Transaction", "Details", "Debit", "Credit", "Balance", "Counted"],
      ...lines.map((l) => {
        const d = describe(l);
        return [toInputDate(l.date), d.title, d.detail, l.debit || "", l.credit || "", l.balance, l.counted ? "yes" : "no"];
      }),
    ]);

  return (
    <div className="space-y-4">
      <PartyBalanceBanner balance={balance} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3">
        <div className="text-sm">
          <p className="text-xs font-semibold text-slate-500">Opening balance</p>
          {opening ? (
            <p className="text-slate-700">
              <span className={`font-semibold ${opening.amount >= 0 ? "text-emerald-600" : "text-red-600"}`}>{fmtMoney(Math.abs(opening.amount), symbol)}</span>{" "}
              {opening.amount >= 0 ? `the ${noun} owed you` : `you owed the ${noun}`} as of {fmtDate(opening.date)}
              {opening.notes && <span className="text-slate-400"> · {opening.notes}</span>}
            </p>
          ) : (
            <p className="text-slate-400">None. Add one if this {noun} had a balance before you started recording here.</p>
          )}
        </div>
        {canOpening && (
          <button className={btnGhost} onClick={() => setOpeningOpen(true)}>
            {opening ? <><FiEdit2 /> Edit</> : <><FiPlus /> Add opening balance</>}
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">All transactions</h3>
            <p className="text-xs text-slate-500">Debit raises what they owe you, credit lowers it. Dr = they owe you, Cr = you owe them.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btnGhost} onClick={exportCsv} disabled={!lines.length}><FiDownload /> Export CSV</button>
            {permissions.paymentsCreate && <button className={btnGhost} onClick={() => setRecording("out")}><FiArrowUpRight /> Money out</button>}
            {permissions.paymentsCreate && <button className={btnGhost} onClick={() => setRecording("in")}><FiArrowDownLeft /> Money in</button>}
          </div>
        </div>
        <Table
          rows={lines}
          rowKey={(l) => l.id}
          onRowClick={open}
          rowClassName={(l) => (l.counted ? "" : "opacity-60")}
          empty={<EmptyState icon={FiFileText} title="No transactions yet" text={`Invoices, bills and payments with this ${noun} will show up here.`} />}
          columns={[
            { key: "date", title: "Date", render: (l) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(l.date)}</span> },
            { key: "what", title: "Transaction", render: (l) => {
              const d = describe(l);
              return (
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-800">{d.title}</p>
                    {d.status}
                  </div>
                  {d.detail && <p className="text-xs text-slate-400">{d.detail}</p>}
                  <BillsChip files={l.payment?.attachments} />
                </div>
              );
            } },
            { key: "debit", title: "Debit", align: "right", render: (l) => (l.debit ? <span className="tabular-nums whitespace-nowrap">{fmtMoney(l.debit, symbol)}</span> : "") },
            { key: "credit", title: "Credit", align: "right", render: (l) => (l.credit ? <span className="tabular-nums whitespace-nowrap">{fmtMoney(l.credit, symbol)}</span> : "") },
            { key: "balance", title: "Balance", align: "right", render: (l) => <BalanceText value={l.balance} symbol={symbol} muted={!l.counted} /> },
            { key: "act", title: "", align: "right", render: (l) => {
              const c = can(l);
              const d = describe(l);
              return (
                <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  {c.openInvoice && <button className={editCls} title="Open invoice" aria-label={`Open invoice ${l.invoice.number}`} onClick={() => navigate(`/accounts/invoices/${l.invoice._id}`)}><FiExternalLink className="w-3.5 h-3.5" /></button>}
                  {c.editInvoice && <button className={editCls} title="Edit invoice" aria-label={`Edit invoice ${l.invoice.number}`} onClick={() => navigate(`/accounts/invoices/${l.invoice._id}/edit`)}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                  {c.editOpening && <button className={editCls} title="Edit opening balance" aria-label="Edit opening balance" onClick={() => setOpeningOpen(true)}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                  {c.editPayment && <button className={editCls} title="Edit payment" aria-label={`Edit ${d.title.toLowerCase()} of ${fmtMoney(l.payment.amount, symbol)}`} onClick={() => setEditingPayment(l.payment)}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                  {c.editBill && !c.editPayment && <button className={editCls} title="Edit bill" aria-label={`Edit ${billName(l.expense)}`} onClick={() => setBillId(l.expense._id)} disabled={billId === l.expense._id && billQuery.isFetching}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                  {c.deletePayment && <button className={deleteCls} title="Delete payment" aria-label={`Delete ${d.title.toLowerCase()} of ${fmtMoney(l.payment.amount, symbol)}`} onClick={() => setToDelete(l)}><FiTrash2 className="w-3.5 h-3.5" /></button>}
                  {c.deleteBill && <button className={deleteCls} title="Delete bill" aria-label={`Delete ${billName(l.expense)}`} onClick={() => setToDelete(l)}><FiTrash2 className="w-3.5 h-3.5" /></button>}
                </div>
              );
            } },
          ]}
        />
        {lines.length > 0 && (
          <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 px-4 py-3 border-t border-slate-100 text-sm">
            <span className="text-slate-500">Total debit <b className="tabular-nums text-slate-800">{fmtMoney(totals.debit, symbol)}</b></span>
            <span className="text-slate-500">Total credit <b className="tabular-nums text-slate-800">{fmtMoney(totals.credit, symbol)}</b></span>
            <span className="text-slate-500">Closing balance <b><BalanceText value={balance} symbol={symbol} /></b></span>
          </div>
        )}
      </div>

      <OpeningDrawer isOpen={openingOpen} onClose={() => setOpeningOpen(false)} party={party} opening={opening} noun={noun} />
      <PaymentDrawer isOpen={!!recording} direction={recording || "in"} partyValue={partyValue} onClose={() => setRecording(null)} />
      <PaymentDrawer isOpen={!!editingPayment} payment={editingPayment} onClose={() => setEditingPayment(null)} />
      <ExpenseDrawer isOpen={!!editingBill} expense={editingBill} kind={editingBill?.kind || "expense"} onClose={() => setBillId(null)} />
      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title={toDelete?.type === "bill" ? `Delete this ${kindNoun(toDelete.expense).toLowerCase()}?` : "Delete this payment?"}
        message={
          toDelete
            ? toDelete.type === "bill"
              ? `${billName(toDelete.expense)}, ${fmtMoney(toDelete.expense.total, symbol)}, will be removed.`
              : `${fmtMoney(toDelete.payment.amount, symbol)} on ${fmtDate(toDelete.payment.date)} will be removed.${toDelete.payment.invoice ? ` Invoice ${toDelete.payment.invoice.number} will show it as unpaid again.` : ""}`
            : ""
        }
        confirmLabel="Delete"
        danger
        busy={removePayment.isPending || removeInvoicePayment.isPending || removeExpense.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default PartyStatement;
