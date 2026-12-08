import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiArrowDownLeft, FiArrowUpRight, FiDownload, FiEdit2, FiSearch, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useCreatePayment, useDeletePayment, useInvoices, useOpenExpenses, usePayments, useUpdateInvoicePayment, useUpdatePayment } from "../hooks/useAccounts";
import { splitParty, usePartyOptions } from "../hooks/useParties";
import { canAnyExpense } from "../permissions";
import SearchableSelect from "../components/SearchableSelect";
import { DepartmentField, DivisionBadge, DivisionFilter } from "../components/Division";
import { PAYMENT_METHODS, RETURN_KINDS, downloadCsv, errorMessage, fmtDate, fmtMoney, kindNoun, methodLabel, rangePresets, returnKindLabel, toInputDate, departmentPayload, departmentText, divisionOf, splitOf } from "../utils/format";
import { ConfirmModal, DateRangeFilter, Drawer, EmptyState, ErrorState, Field, PageHeader, Pagination, Spinner, StatCard, Table, btnGhost, btnPrimary, inputCls, selectCls } from "../components/ui";

const blank = (direction = "in") => ({
  direction,
  party: "",
  invoice: "",
  expense: "",
  division: "agency",
  split: null,
  amount: "",
  date: toInputDate(new Date()),
  method: "bank_transfer",
  reference: "",
  notes: "",
  returnKind: "profit_share",
});

const DIRECTIONS = [
  { value: "", label: "All" },
  { value: "in", label: "Pay in" },
  { value: "out", label: "Pay out" },
];

// Older API responses carry only `project`, so fall back to it
const partyOf = (row) => row.party || { name: row.project?.name, type: "client" };

const statusLabel = (row) => (row.direction === "in" ? "Received" : "Paid out");

const PARTY_TYPES = { client: "Client", vendor: "Vendor", staff: "Staff", investor: "Investor" };
const partyType = (row) => PARTY_TYPES[partyOf(row).type] || "Client";

// What a payment with no invoice or expense behind it was
const PLAIN_PURPOSE = {
  client: { in: "Advance", out: "Refund" },
  vendor: { in: "Vendor refund", out: "Vendor payment" },
  staff: { in: "Received from staff", out: "Paid to staff" },
  investor: { in: "Investment", out: "Return" },
};

// The text shown under a payment: what it was for
export const paymentPurpose = (r) => {
  if (r.invoice) return `Invoice ${r.invoice.number}`;
  if (r.expense) return `${kindNoun(r.expense)}: ${r.expense.description}${r.expense.billNumber ? ` (${r.expense.billNumber})` : ""}`;
  if (partyOf(r).type === "investor" && r.direction === "out") return `Return: ${returnKindLabel(r.returnKind)}`;
  return PLAIN_PURPOSE[partyOf(r).type]?.[r.direction];
};

const DRAWER_HINTS = {
  in: {
    staff: "Money this person paid back to the company.",
    none: "Money you received from a client or vendor.",
    client: "The client paid you: an invoice payment, an advance or a retainer.",
    vendor: "The vendor paid you back: a refund or a returned advance.",
    investor: "An investment: money the investor put into the company. It is not income, so it stays out of profit.",
  },
  out: {
    staff: "A reimbursement or other payment to this person. Record salaries and salary advances in Payroll, or they count twice.",
    none: "Money you paid to a client or vendor.",
    client: "You paid the client: for a bill under Expenses, or a refund.",
    vendor: "You paid the vendor: for a bill under Expenses, or as an advance.",
    investor: "A return paid to the investor: profit share, interest or their capital back. It is not an expense, so it stays out of profit.",
  },
};

// The party a payment row is with, as the value the party select holds
const valueOfRow = (row) => {
  const party = partyOf(row);
  if (!party._id) return "";
  if (party.type === "vendor") return `vendor:${party._id}`;
  if (party.type === "staff") return `staff:${party._id}`;
  if (party.type === "investor") return `investor:${party._id}`;
  return party.noProject ? `account:${party._id}` : `client:${party._id}`;
};

// Who an expense was paid to, as the value the party select holds
const valueOfExpense = (x) => {
  const id = (v) => v?._id || v;
  if (x.staff) return `staff:${id(x.staff)}`;
  if (x.partyProject) return `client:${id(x.partyProject)}`;
  if (x.partyClient) return `account:${id(x.partyClient)}`;
  if (x.vendorRef) return `vendor:${id(x.vendorRef)}`;
  return "";
};

/**
 * Record, or edit, money in or out.
 *   staff / investor - fixes the party, when opened from that person's page
 *   payment          - a row from the list: the drawer edits it instead
 *   forExpense       - an expense to record a Payment Out for: it is linked as it is saved
 */
export const PaymentDrawer = ({ isOpen, onClose, direction, staff, investor, payment, forExpense }) => {
  const { symbol, permissions } = useAccountsContext();
  const create = useCreatePayment();
  const update = useUpdatePayment();
  const updateOnInvoice = useUpdateInvoicePayment();
  const fixedParty = Boolean(staff || investor || payment);
  const partyOptions = usePartyOptions(isOpen && !fixedParty, { investors: true });
  const [form, setForm] = useState(blank());
  const editing = Boolean(payment);
  // A payment recorded on an invoice is changed through the invoice
  const onInvoiceOnly = payment?.source === "invoice";

  useEffect(() => {
    if (!isOpen) return;
    if (payment) {
      setForm({
        direction: payment.direction,
        party: valueOfRow(payment),
        invoice: payment.invoice?._id || "",
        expense: payment.expense?._id || "",
        division: divisionOf(payment),
        split: splitOf(payment),
        amount: String(payment.amount),
        date: toInputDate(payment.date),
        method: payment.method || "bank_transfer",
        reference: payment.reference || "",
        notes: payment.notes || "",
        returnKind: payment.returnKind || "profit_share",
      });
    } else if (forExpense) {
      setForm({
        ...blank("out"),
        party: valueOfExpense(forExpense),
        expense: forExpense._id,
        division: divisionOf(forExpense),
        split: splitOf(forExpense),
        amount: String(forExpense.balanceDue ?? Math.max((forExpense.total || 0) - (forExpense.linkedPaid || 0), 0)),
        method: forExpense.paymentMethod || "bank_transfer",
      });
    } else {
      setForm({
        ...blank(direction),
        party: staff ? `staff:${staff._id}` : investor ? `investor:${investor._id}` : "",
        division: divisionOf(staff),
      });
    }
    // The ids are enough: the staff and investor objects are re-made on every refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, direction, staff?._id, investor?._id, payment?._id, forExpense?._id]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isIn = form.direction === "in";

  const party = splitParty(form.party);
  const clientId = party.project || party.accountClient || "";
  const clientKey = party.accountClient ? "accountClient" : "project";
  const isInvestor = Boolean(party.investor);

  // Money received from a client can be applied to one of their unpaid invoices
  const { data: invoiceData } = useInvoices({ [clientKey]: clientId, limit: 100 }, isOpen && isIn && !!clientId && !onInvoiceOnly);
  const openInvoices = useMemo(
    () => (invoiceData?.invoices || []).filter((i) => (i[clientKey]?._id || i[clientKey]) === clientId).filter((i) => i.status !== "void" && (i.balance > 0.009 || i._id === payment?.invoice?._id)),
    [invoiceData, clientKey, clientId, payment]
  );
  const invoiceOptions = openInvoices.map((i) => ({
    value: i._id,
    label: i.number,
    hint: i._id === payment?.invoice?._id ? "Applied now" : `${fmtMoney(i.balance, i.currencySymbol || symbol)} due`,
  }));
  const chosenInvoice = openInvoices.find((i) => i._id === form.invoice);

  // Money paid out can settle one of that party's unpaid expenses
  const payee = form.party && !isInvestor ? party : null;
  const canApplyExpense = !isIn && !!payee && canAnyExpense(permissions, "Edit") && !forExpense;
  const { data: expenseData } = useOpenExpenses(payee, isOpen && canApplyExpense);
  const openExpenses = expenseData?.expenses || [];
  const expenseOptions = openExpenses.map((x) => ({
    value: x._id,
    label: x.description,
    hint: [x.paidByHand ? "Marked paid" : null, x.kind && x.kind !== "expense" ? kindNoun(x) : null, `${fmtMoney(x.balance, symbol)} due`, x.billNumber, fmtDate(x.date)].filter(Boolean).join(" · "),
  }));
  // The expense this payment is on may be fully covered, so it is not in the open list
  if (payment?.expense && !expenseOptions.some((o) => o.value === payment.expense._id)) {
    expenseOptions.unshift({ value: payment.expense._id, label: payment.expense.description, hint: "Applied now" });
  }
  const chosenExpense = openExpenses.find((x) => x._id === form.expense);

  const chosen = chosenInvoice || chosenExpense || (forExpense ? { balance: forExpense.balanceDue, ...forExpense } : null);
  // Money for a bill belongs to the bill's department
  const billDivision = onInvoiceOnly || form.invoice || form.expense ? (chosen ? divisionOf(chosen) : divisionOf(payment)) : null;
  const billSplit = billDivision ? splitOf(chosen || payment) : null;
  const chosenSymbol = chosenInvoice?.currencySymbol || symbol;
  const busy = create.isPending || update.isPending || updateOnInvoice.isPending;

  const submit = async (e) => {
    e?.preventDefault();
    if (busy) return;
    if (!form.party) return toast.error("Choose the party");
    if (!(Number(form.amount) > 0)) return toast.error("Enter an amount greater than zero");
    const returnKind = isInvestor && !isIn ? form.returnKind : undefined;
    try {
      if (editing) {
        const fields = { amount: Number(form.amount), date: form.date, method: form.method, reference: form.reference, notes: form.notes };
        if (onInvoiceOnly) {
          await updateOnInvoice.mutateAsync({ id: payment.invoice._id, paymentId: payment._id, data: fields });
        } else {
          const data = { ...fields, returnKind };
          if (!billDivision) Object.assign(data, departmentPayload(form.division, form.split));
          // Only what changed: the link is left alone otherwise
          if (isIn && clientId && form.invoice !== (payment.invoice?._id || "")) data.invoice = form.invoice || null;
          if (canApplyExpense && form.expense !== (payment.expense?._id || "")) data.expense = form.expense || null;
          await update.mutateAsync({ id: payment._id, data });
        }
      } else {
        await create.mutateAsync({
          ...form,
          party: undefined,
          ...party,
          amount: Number(form.amount),
          ...(billDivision ? { division: billDivision } : departmentPayload(form.division, form.split)),
          invoice: isIn && clientId ? form.invoice || undefined : undefined,
          expense: (canApplyExpense || forExpense) && !isIn ? form.expense || undefined : undefined,
          returnKind,
        });
      }
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const title = editing
    ? `Edit ${isIn ? "pay in" : "pay out"}`
    : forExpense
      ? "Record pay out for this bill"
      : isInvestor
        ? isIn ? "Investment — money put in" : "Return — paid to investor"
        : isIn ? "Pay in — received from party" : "Pay out — paid to party";
  const saveLabel = editing ? "Save changes" : isIn ? "Record pay in" : "Record pay out";

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width="max-w-md"
      footer={
        <>
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Saving…" : saveLabel}</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        {!editing && !forExpense && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Direction">
            {DIRECTIONS.slice(1).map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => set({ direction: d.value, invoice: "", expense: "" })}
                className={`rounded-lg py-1.5 text-sm font-semibold transition-colors ${form.direction === d.value ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}
        <p className="text-xs text-slate-500">
          {DRAWER_HINTS[form.direction][isInvestor ? "investor" : clientId ? "client" : party.vendor ? "vendor" : party.staff ? "staff" : "none"]}
        </p>

        {staff ? (
          <Field label="Staff member"><input className={inputCls} value={staff.name} disabled /></Field>
        ) : investor ? (
          <Field label="Investor"><input className={inputCls} value={investor.name} disabled /></Field>
        ) : payment ? (
          <Field label={partyType(payment)}><input className={inputCls} value={partyOf(payment).name || ""} disabled /></Field>
        ) : forExpense && valueOfExpense(forExpense) ? (
          <Field label="Paid to"><input className={inputCls} value={forExpense.vendorRef?.name || forExpense.partyProject?.name || forExpense.partyClient?.name || forExpense.vendor || (forExpense.staff ? "Staff member" : "")} disabled /></Field>
        ) : (
          <Field label="Party" required hint={forExpense ? "This bill has no vendor recorded, so choose who was paid" : undefined}>
            <SearchableSelect
              value={form.party}
              onChange={(value) => set({ party: value, invoice: "", expense: forExpense ? forExpense._id : "" })}
              options={forExpense ? partyOptions.filter((o) => !o.value.startsWith("investor:")) : partyOptions}
              placeholder="Select party"
              searchPlaceholder="Search clients, vendors and investors…"
              emptyText="No party found"
            />
          </Field>
        )}

        {isInvestor && !isIn && (
          <Field label="What is this return?" required>
            <select className={selectCls} value={form.returnKind} onChange={(e) => set({ returnKind: e.target.value })} aria-label="Return kind">
              {RETURN_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </Field>
        )}

        {isIn && clientId && !onInvoiceOnly && (
          <Field label={editing ? "Applied to invoice" : "Apply to invoice"} hint={form.invoice ? undefined : editing ? "Not on an invoice: it is held as an advance" : "Leave empty to keep it as an advance"}>
            <SearchableSelect
              value={form.invoice}
              onChange={(invoice) => {
                const inv = openInvoices.find((i) => i._id === invoice);
                set({ invoice, amount: inv && !form.amount ? String(inv.balance) : form.amount });
              }}
              options={invoiceOptions}
              placeholder="Not for an invoice (advance)"
              searchPlaceholder="Search invoices…"
              clearLabel="Not for an invoice (advance)"
              emptyText="No unpaid invoices for this client"
            />
          </Field>
        )}
        {onInvoiceOnly && (
          <Field label="Applied to invoice" hint="Recorded on the invoice, so it is edited here and there together">
            <input className={inputCls} value={payment.invoice.number} disabled />
          </Field>
        )}

        {canApplyExpense && (
          <Field label={editing ? "Applied to expense or purchase" : "Apply to expense or purchase"} hint={form.expense ? undefined : "Leave empty to record the money only. Costs reach reports through Expenses and Purchases."}>
            <SearchableSelect
              value={form.expense}
              onChange={(expense) => {
                const x = openExpenses.find((o) => o._id === expense);
                set({ expense, amount: x && !form.amount ? String(x.balance) : form.amount });
              }}
              options={expenseOptions}
              placeholder="Not for a bill"
              searchPlaceholder="Search bills…"
              clearLabel="Not for a bill"
              emptyText={staff ? "No unpaid expenses for this person" : "No unpaid bills for this party"}
            />
          </Field>
        )}
        {forExpense && (
          <Field label="For the bill" hint={`${fmtMoney(forExpense.balanceDue ?? 0, symbol)} still to pay`}>
            <input className={inputCls} value={`${kindNoun(forExpense)}: ${forExpense.description}`} disabled />
          </Field>
        )}
        <Field label="Department" required hint={billDivision ? "Taken from the bill chosen above" : form.split ? undefined : "Money for both departments can be split between them"}>
          <DepartmentField
            value={billDivision ? { division: billDivision, split: billSplit } : { division: form.division, split: form.split }}
            onChange={(dept) => set(dept)}
            total={Number(form.amount) || 0}
            symbol={symbol}
            disabled={!!billDivision}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required hint={chosen && chosen.balance !== undefined ? `Balance due ${fmtMoney(chosen.balance, chosenSymbol)}` : undefined}>
            <input type="number" min="0" step="any" className={inputCls} value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          </Field>
          <Field label="Date"><input type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label="Method">
            <select className={selectCls} value={form.method} onChange={(e) => set({ method: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
          <Field label="Reference / UTR"><input className={inputCls} value={form.reference} onChange={(e) => set({ reference: e.target.value })} /></Field>
        </div>
        <Field label="Notes"><textarea rows={2} className={inputCls} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </form>
    </Drawer>
  );
};

const Payments = () => {
  const { permissions, settings, symbol } = useAccountsContext();
  const presets = useMemo(() => rangePresets(settings?.financialYearStartMonth || 4), [settings]);
  const [range, setRange] = useState({ from: presets[0].from, to: presets[0].to });
  const [direction, setDirection] = useState("");
  const [party, setParty] = useState("");
  const [division, setDivision] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [drawer, setDrawer] = useState({ open: false, direction: "in" });
  const [toDelete, setToDelete] = useState(null);
  const [editing, setEditing] = useState(null);
  const { paymentsCreate: canCreate, paymentsEdit, paymentsDelete, invoicesView } = permissions;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, direction, party, range, division]);

  const partyOptions = usePartyOptions(true, { investors: true });
  const { data, isLoading, isError, error, refetch } = usePayments({ ...range, direction, division, ...splitParty(party), search: debounced, page, limit: 20 });
  const remove = useDeletePayment();

  const exportCsv = () => {
    downloadCsv(`payments-${range.from}-to-${range.to}.csv`, [
      ["Date", "Department", "Party", "Party type", "Status", "Amount", "Method", "Reference", "Invoice", "Expense", "Receipt", "Notes"],
      ...(data?.payments || []).map((p) => [toInputDate(p.date), departmentText(p), partyOf(p).name, partyType(p), statusLabel(p), p.amount, methodLabel(p.method), p.reference, p.invoice?.number || "", p.expense?.description || "", p.receiptNumber, p.notes]),
    ]);
  };

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Money received from and paid to your clients and vendors."
        actions={
          <>
            <button className={btnGhost} onClick={exportCsv} disabled={!data?.payments?.length}><FiDownload /> Export page</button>
            {canCreate && (
              <>
                <button className={btnGhost} onClick={() => setDrawer({ open: true, direction: "out" })}><FiArrowUpRight /> Pay out</button>
                <button className={btnPrimary} onClick={() => setDrawer({ open: true, direction: "in" })}><FiArrowDownLeft /> Pay in</button>
              </>
            )}
          </>
        }
      />

      <div className="mb-4"><DateRangeFilter value={range} onChange={setRange} fyStartMonth={settings?.financialYearStartMonth} /></div>

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <StatCard label="Money in" value={fmtMoney(data.summary.moneyIn, symbol)} sub="received from parties" />
          <StatCard label="Money out" value={fmtMoney(data.summary.moneyOut, symbol)} sub="paid to parties" />
          <StatCard label="Net" value={fmtMoney(data.summary.net, symbol)} sub="in minus out" />
          <StatCard label="Advance held" value={fmtMoney(data.summary.advance, symbol)} sub="from clients, not on an invoice" />
        </div>
      )}

      <div className="bg-white border border-slate-100 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input className={`${inputCls} !pl-9`} placeholder="Search party, reference or invoice" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="w-52">
            <SearchableSelect
              value={party}
              onChange={setParty}
              options={partyOptions}
              placeholder="All parties"
              searchPlaceholder="Search clients, vendors and investors…"
              clearLabel="All parties"
              emptyText="No party found"
            />
          </div>
          <DivisionFilter value={division} onChange={setDivision} />
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Direction">
            {DIRECTIONS.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setDirection(d.value)}
                className={`rounded-lg px-3 py-1 text-sm font-semibold transition-colors ${direction === d.value ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <>
            <Table
              rows={data.payments}
              rowKey={(r) => `${r.source}-${r._id}`}
              empty={<EmptyState title="No payments in this period" text={canCreate ? "Record money received from, or paid to, a client or vendor." : undefined} action={canCreate && <button className={btnPrimary} onClick={() => setDrawer({ open: true, direction: "in" })}><FiArrowDownLeft /> Pay in</button>} />}
              columns={[
                { key: "date", title: "Date", render: (r) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(r.date)}</span> },
                { key: "party", title: "Party", render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-800">{partyOf(r).name}</p>
                    <p className="text-[11px] text-slate-400">{partyType(r)}</p>
                  </div>
                ) },
                { key: "status", title: "Status", render: (r) => (
                  <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full ${r.direction === "in" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {r.direction === "in" ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                    {statusLabel(r)}
                  </span>
                ) },
                { key: "division", title: "Department", render: (r) => <DivisionBadge value={r.division} split={r.split} /> },
                { key: "method", title: "Method", render: (r) => (
                  <span className="inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{methodLabel(r.method)}</span>
                ) },
                { key: "details", title: "Details", render: (r) => (
                  <div className="text-xs text-slate-500">
                    <p>{[r.reference, r.receiptNumber].filter(Boolean).join(" · ")}</p>
                    <p className="text-slate-400">
                      {r.invoice ? <>Invoice {invoicesView ? <Link className="text-[#3F8CFF] hover:underline" to={`/accounts/invoices/${r.invoice._id}`}>{r.invoice.number}</Link> : r.invoice.number}</> : paymentPurpose(r)}
                      {r.direction === "out" && !r.expense && ["vendor", "staff"].includes(partyOf(r).type) ? " · not linked to a bill" : ""}
                      {r.notes ? ` · ${r.notes}` : ""}
                    </p>
                  </div>
                ) },
                { key: "amount", title: "Amount", align: "right", render: (r) => (
                  <span className={`font-semibold ${r.direction === "in" ? "text-emerald-600" : "text-amber-600"}`}>
                    {r.direction === "in" ? "+" : "−"}{fmtMoney(r.amount, symbol)}
                  </span>
                ) },
                ...(paymentsEdit || paymentsDelete ? [{ key: "act", title: "", align: "right", render: (r) => (
                  <div className="flex items-center justify-end gap-1">
                    {paymentsEdit && <button className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center" aria-label={`Edit ${statusLabel(r).toLowerCase()} ${partyOf(r).name}`} onClick={() => setEditing(r)}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                    {paymentsDelete && (r.source === "ledger"
                      ? <button className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center" aria-label="Delete" onClick={() => setToDelete(r)}><FiTrash2 className="w-3.5 h-3.5" /></button>
                      : <span className="text-[11px] text-slate-300" title="Recorded on the invoice. Remove it from there.">on invoice</span>)}
                  </div>
                ) }] : []),
              ]}
            />
            <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
          </>
        )}
      </div>

      <PaymentDrawer isOpen={drawer.open} direction={drawer.direction} onClose={() => setDrawer((d) => ({ ...d, open: false }))} />
      <PaymentDrawer isOpen={!!editing} payment={editing} onClose={() => setEditing(null)} />
      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this payment?"
        message={toDelete ? `${toDelete.direction === "in" ? "Pay in" : "Pay out"} of ${fmtMoney(toDelete.amount, symbol)} for ${partyOf(toDelete).name}${toDelete.invoice ? ` will be removed, and taken off invoice ${toDelete.invoice.number}` : toDelete.expense ? ` will be removed from the ${kindNoun(toDelete.expense).toLowerCase()} "${toDelete.expense.description}". If this payment had closed it, it becomes unpaid again` : " will be removed"}.` : ""}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutateAsync(toDelete._id).then(() => setToDelete(null)).catch(() => setToDelete(null))}
      />
    </div>
  );
};

export default Payments;
