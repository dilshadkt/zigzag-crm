import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiDownload, FiEdit2, FiTrash2 } from "react-icons/fi";
import Modal from "../../../components/shared/modal";
import { useAccountsContext } from "../context";
import { useCashBook, useExpense, useSaveSettings, useUpdateAdvance, useUpdateInvoicePayment, useUpdatePayment } from "../hooks/useAccounts";
import { ExpenseDrawer } from "../pages/Expenses";
import { canAnyExpense } from "../permissions";
import { DIVISIONS, PAYMENT_METHODS, divisionLabel, downloadCsv, fmtDate, fmtMoney, methodLabel, toInputDate } from "../utils/format";
import { Card, ErrorState, Field, Spinner, StatCard, Table, btnGhost, btnPrimary, inputCls, selectCls } from "./ui";
import { DivisionBadge, DivisionSelect } from "./Division";
import { DeleteTransferModal, TransferDrawer } from "./CashTransfer";

const SOURCES = {
  invoice: "Invoice",
  payment: "Payments",
  expense: "Expense",
  purchase: "Purchase",
  asset: "Asset",
  salary: "Salary",
  advance: "Advance",
  fee: "Course fee",
  capital: "Owner's capital",
  income: "Other income",
  transfer: "Transfer",
};

const NOTES = {
  cash: "Cash only.",
  bank: "Bank transfer, UPI, cheque and card, across all bank accounts. A cheque counts on the date it was entered.",
};

const formFor = (saved) => ({
  amount: saved?.amount ? String(saved.amount) : "",
  date: saved?.date ? toInputDate(saved.date) : "",
});

// Each department has its own opening balance
const OpeningModal = ({ book, name, saved, initial, onClose }) => {
  const save = useSaveSettings();
  const [division, setDivision] = useState(initial);
  const [form, setForm] = useState(() => formFor(saved?.[initial]));
  const pick = (value) => {
    setDivision(value);
    setForm(formFor(saved?.[value]));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (save.isPending) return;
    if (form.amount === "" || !Number.isFinite(Number(form.amount))) return toast.error("Enter the opening balance (0 is fine)");
    if (!form.date) return toast.error("Choose the date it applies from");
    const value = { amount: Number(form.amount), date: form.date };
    // The agency's are stored by book; the academy's sit alongside
    const openingBalances = division === "academy" ? { academy: { [book]: value } } : { [book]: value };
    try {
      await save.mutateAsync({ openingBalances });
      onClose();
    } catch {
      // the mutation hook already showed the error
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`${name} opening balance`}>
      <form onSubmit={submit} className="pt-4 space-y-3">
        <Field label="Department">
          <DivisionSelect value={division} onChange={pick} />
        </Field>
        <Field label="Amount held" required hint={book === "bank" ? "All bank accounts together. Use a minus sign for an overdraft." : "Cash in hand."}>
          <input type="number" step="any" className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} autoFocus />
        </Field>
        <Field label="At the start of" required hint="Entries dated before this are treated as already included in the amount.">
          <input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
};

/**
 * Change the date, amount, method or reference of a payment, an invoice payment or a
 * salary advance. Each is saved where it lives, so every other report follows.
 */
const EditTransactionModal = ({ row, onClose }) => {
  const { symbol } = useAccountsContext();
  const updatePayment = useUpdatePayment();
  const updateOnInvoice = useUpdateInvoicePayment();
  const updateAdvance = useUpdateAdvance();
  const { ref } = row;
  // A recovered advance has been taken off a payslip: only how it was paid can change
  const locked = ref.kind === "advance" && ref.locked;
  const hasReference = ref.kind !== "advance";
  const [form, setForm] = useState({
    date: toInputDate(row.date),
    amount: String(ref.amount ?? row.amount),
    method: row.method || "bank_transfer",
    reference: ref.reference || "",
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const busy = updatePayment.isPending || updateOnInvoice.isPending || updateAdvance.isPending;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!locked && !(Number(form.amount) > 0)) return toast.error("Enter an amount greater than zero");
    if (!locked && !form.date) return toast.error("Choose the date");
    const fields = { amount: Number(form.amount), date: form.date, method: form.method, reference: form.reference };
    try {
      if (ref.kind === "payment") await updatePayment.mutateAsync({ id: ref.id, data: fields });
      else if (ref.kind === "invoice") await updateOnInvoice.mutateAsync({ id: ref.parent, paymentId: ref.id, data: fields });
      else await updateAdvance.mutateAsync({ id: ref.id, data: locked ? { method: form.method } : { amount: fields.amount, date: fields.date, method: fields.method } });
      onClose();
    } catch {
      // the mutation hooks already showed the error
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Edit transaction">
      <form onSubmit={submit} className="pt-4 space-y-3">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-sm font-semibold text-slate-800">{row.particulars}</p>
          <p className="text-xs text-slate-500">{[row.details, row.direction === "in" ? "Money in" : "Money out"].filter(Boolean).join(" · ")}</p>
        </div>
        {row.shared && <p className="text-xs text-slate-500">This is shared between both departments, so the amount below is the whole payment ({fmtMoney(ref.amount, symbol)}).</p>}
        {locked && <p className="text-xs text-amber-700">This advance has been recovered from a payslip, so only how it was paid can change.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required>
            <input type="number" min="0" step="any" className={inputCls} value={form.amount} onChange={(e) => set({ amount: e.target.value })} disabled={locked} autoFocus={!locked} />
          </Field>
          <Field label="Date" required>
            <input type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} disabled={locked} />
          </Field>
          <Field label="Method">
            <select className={selectCls} value={form.method} onChange={(e) => set({ method: e.target.value })} autoFocus={locked}>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
          {hasReference && (
            <Field label="Reference / UTR">
              <input className={inputCls} value={form.reference} onChange={(e) => set({ reference: e.target.value })} />
            </Field>
          )}
        </div>
        <p className="text-xs text-slate-500">Changing the method to cash moves it to the Cash report.</p>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
};

// A bill, purchase or asset is edited in the same drawer as on its own page
const ExpenseEditor = ({ id, onClose }) => {
  const { data } = useExpense(id);
  const expense = data?.expense;
  return <ExpenseDrawer isOpen={Boolean(expense)} expense={expense || null} kind={expense?.kind || "expense"} onClose={onClose} />;
};

const Notice = ({ children }) => (
  <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">{children}</p>
);

/** The cash report or the bank report: every movement with a running balance. */
const CashBookReport = ({ book, range, division = "", method = "" }) => {
  const { symbol, permissions } = useAccountsContext();
  const q = useCashBook(book, { ...range, division, method });
  const [editing, setEditing] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [deleteRow, setDeleteRow] = useState(null);
  const name = book === "cash" ? "Cash" : "Bank";

  // What can be done to a transaction depends on where it was recorded
  const canEditRow = (r) => {
    const kind = r.ref?.kind;
    if (kind === "payment" || kind === "invoice") return permissions.paymentsEdit || permissions.invoicesEdit;
    if (kind === "advance") return permissions.payrollEdit;
    if (kind === "transfer") return permissions.cashBankEdit;
    if (kind === "expense") return canAnyExpense(permissions, "Edit");
    return false;
  };
  const rowAction = (r) => {
    if (r.edge || !r.ref) return null;
    const canDelete = r.ref.kind === "transfer" && permissions.cashBankDelete;
    if (canEditRow(r) || canDelete) {
      return (
        <div className="flex items-center justify-end gap-1">
          {canEditRow(r) && (
            <button
              className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center"
              title="Edit transaction"
              aria-label={`Edit transaction ${r.particulars}`}
              onClick={() => setEditRow(r)}
            >
              <FiEdit2 className="w-3.5 h-3.5" />
            </button>
          )}
          {canDelete && (
            <button
              className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center"
              title="Delete transfer"
              aria-label={`Delete transfer ${r.particulars}`}
              onClick={() => setDeleteRow(r)}
            >
              <FiTrash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }
    // Salary and course fees are changed where they are paid
    if (r.ref.kind === "salary" && permissions.payrollView) {
      return <Link className="text-[11px] font-semibold text-[#3F8CFF] hover:underline whitespace-nowrap" to={r.ref.parent ? `/accounts/payroll/runs/${r.ref.parent}` : "/accounts/payroll"}>In payroll</Link>;
    }
    if (r.ref.kind === "capital" && permissions.capitalView) {
      return <Link className="text-[11px] font-semibold text-[#3F8CFF] hover:underline whitespace-nowrap" to="/accounts/capital">In capital</Link>;
    }
    if (r.ref.kind === "income" && permissions.otherIncomeView) {
      return <Link className="text-[11px] font-semibold text-[#3F8CFF] hover:underline whitespace-nowrap" to="/accounts/other-income">In other income</Link>;
    }
    if (r.ref.kind === "fee") return <span className="text-[11px] text-slate-300 whitespace-nowrap" title="Change it from the student's fees in Academy">In Academy</span>;
    return null;
  };

  if (q.isLoading) return <Spinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const d = q.data;
  const money = (v) => (v === null ? "—" : fmtMoney(v, symbol));
  const shown = division ? [division] : DIVISIONS.map((x) => x.value);
  const missing = shown.filter((x) => !d.openingSettings?.[x]?.date);
  const showMethod = book === "bank";

  // The opening and closing balances sit in the table, as in a cash book
  // Narrowed to one method, the balances (of the whole bank) are left out: just a total
  const narrowed = Boolean(d.method);
  const rows = d.beforeOpening
    ? []
    : narrowed
      ? [...d.transactions, { id: "closing", edge: `Total, ${methodLabel(d.method)}`, date: d.to, receipts: d.receipts, payments: d.payments }]
      : [
          { id: "opening", edge: "Opening balance", date: d.from, balance: d.openingBalance },
          ...d.transactions,
          { id: "closing", edge: "Closing balance", date: d.to, balance: d.closingBalance, receipts: d.receipts, payments: d.payments },
        ];

  const exportCsv = () =>
    downloadCsv(`${book}-report-${d.method ? `${d.method}-` : ""}${division || "all"}-${toInputDate(d.from)}-to-${toInputDate(d.to)}.csv`, [
      ["Date", "Particulars", "Details", "Department", "Source", "Method", "Reference", "Receipt", "Payment", "Balance"],
      ...rows.map((r) =>
        r.edge
          ? [toInputDate(r.date), r.edge, "", "", "", "", "", r.receipts ?? "", r.payments ?? "", r.balance ?? ""]
          : [toInputDate(r.date), r.particulars, r.details, divisionLabel(r.division), SOURCES[r.source] || r.source, methodLabel(r.method), r.reference, r.direction === "in" ? r.amount : "", r.direction === "out" ? r.amount : "", r.balance ?? ""]
      ),
    ]);

  const amountCell = (r, direction) => {
    if (r.edge) {
      const value = direction === "in" ? r.receipts : r.payments;
      return value === undefined ? "" : <span className="font-bold">{money(value)}</span>;
    }
    if (r.direction !== direction) return <span className="text-slate-300">—</span>;
    return <span className={`font-semibold ${direction === "in" ? "text-emerald-600" : "text-amber-600"}`}>{money(r.amount)}</span>;
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Opening balance" value={money(d.openingBalance)} sub={narrowed ? "whole bank, not by method" : d.beforeOpening ? undefined : `start of ${fmtDate(d.from)}`} />
        <StatCard label="Receipts" value={money(d.receipts)} sub="money in" tone="good" />
        <StatCard label="Payments" value={money(d.payments)} sub="money out" tone="warn" />
        <StatCard label="Closing balance" value={money(d.closingBalance)} sub={narrowed ? "whole bank, not by method" : d.beforeOpening ? undefined : `end of ${fmtDate(d.to)}`} tone={d.closingBalance < 0 ? "bad" : "default"} />
      </div>

      {d.accounts?.length > 0 && (
        <p className="text-xs text-slate-600">
          <b>{name} accounts{division ? ` for ${divisionLabel(division)}` : ""}:</b> {d.accounts.map((a) => `${a.name} (${divisionLabel(a.division)})`).join(", ")}
        </p>
      )}
      {narrowed && <Notice>Showing {methodLabel(d.method)} only. Balances belong to the whole bank, so choose All methods to see them.</Notice>}
      {missing.length > 0 && !narrowed && (
        <Notice>
          No opening balance is set for {name.toLowerCase()} ({missing.map(divisionLabel).join(" and ")}), so that balance counts only what is recorded here.
          {permissions.settingsEdit ? " Set one to match what you actually hold." : " Ask someone who manages accounts settings to set it."}
        </Notice>
      )}
      {d.beforeOpening && <Notice>This period ends before the opening balance date ({fmtDate(d.openingDate)}). Choose a later period.</Notice>}
      {!d.beforeOpening && d.startsLate && <Notice>The report starts on {fmtDate(d.openingDate)}, the opening balance date.</Notice>}
      {d.unassigned.count > 0 && (
        <Notice>
          {d.unassigned.count} {d.unassigned.count === 1 ? "entry" : "entries"} in this period ({money(d.unassigned.moneyIn)} in, {money(d.unassigned.moneyOut)} out)
          {d.unassigned.count === 1 ? " is" : " are"} marked &quot;Other&quot; or {d.unassigned.count === 1 ? "has" : "have"} no payment method, so {d.unassigned.count === 1 ? "it is" : "they are"} in neither the cash nor the bank report.
        </Notice>
      )}

      <Card
        title={`${name} transactions`}
        subtitle={NOTES[book]}
        padded={false}
        actions={
          <div className="flex flex-wrap gap-2">
            {permissions.settingsEdit && <button className={btnGhost} onClick={() => setEditing(true)}><FiEdit2 /> Opening balance</button>}
            <button className={btnGhost} onClick={exportCsv} disabled={!rows.length}><FiDownload /> Export CSV</button>
          </div>
        }
      >
        <Table
          rows={rows}
          rowKey={(r) => r.id}
          dense
          empty={<p className="p-8 text-center text-sm text-slate-400">Nothing to show for this period.</p>}
          columns={[
            { key: "date", title: "Date", render: (r) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(r.date)}</span> },
            { key: "particulars", title: "Particulars", render: (r) => (r.edge
              ? <span className="font-bold text-slate-800">{r.edge}</span>
              : (
                <div>
                  <p className="font-semibold text-slate-800">{r.particulars}</p>
                  <p className="text-[11px] text-slate-400">{[r.details, r.reference].filter(Boolean).join(" · ")}</p>
                </div>
              )) },
            { key: "source", title: "From", render: (r) => !r.edge && <span className="inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{SOURCES[r.source] || r.source}</span> },
            ...(!division ? [{ key: "division", title: "Department", render: (r) => !r.edge && <DivisionBadge value={r.division} /> }] : []),
            ...(showMethod ? [{ key: "method", title: "Method", render: (r) => !r.edge && <span className="text-xs text-slate-600 whitespace-nowrap">{methodLabel(r.method)}</span> }] : []),
            { key: "in", title: "Receipts", align: "right", render: (r) => amountCell(r, "in") },
            { key: "out", title: "Payments", align: "right", render: (r) => amountCell(r, "out") },
            { key: "balance", title: "Balance", align: "right", render: (r) => (r.balance == null ? "" : <span className={`font-semibold whitespace-nowrap ${r.balance < 0 ? "text-red-600" : "text-slate-800"}`}>{money(r.balance)}</span>) },
            { key: "act", title: "", align: "right", render: rowAction },
          ]}
        />
      </Card>

      <p className="text-xs text-slate-500">
        Counts invoice payments, entries under Payments, expenses and purchases (assets too) marked Paid, salary payments, salary advances, academy course fees, other income, the owner&apos;s capital, and transfers between cash and bank.
        Anything still Unpaid is not counted until marked Paid.
      </p>

      {editRow && editRow.ref.kind === "expense" && <ExpenseEditor id={editRow.ref.id} onClose={() => setEditRow(null)} />}
      {editRow && !["expense", "transfer"].includes(editRow.ref.kind) && <EditTransactionModal key={editRow.id} row={editRow} onClose={() => setEditRow(null)} />}
      <TransferDrawer isOpen={editRow?.ref.kind === "transfer"} row={editRow} onClose={() => setEditRow(null)} />
      <DeleteTransferModal row={deleteRow} onClose={() => setDeleteRow(null)} />
      {editing && <OpeningModal book={book} name={name} saved={d.openingSettings} initial={division || "agency"} onClose={() => setEditing(false)} />}
    </div>
  );
};

export default CashBookReport;
