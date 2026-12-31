import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiArrowDownLeft, FiArrowUpRight, FiDownload, FiEdit2, FiPlus, FiSearch, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useCreatePayment, useDeletePayment, useInvoices, useOpenExpenses, usePayments, useUpdateInvoicePayment, useUpdatePayment } from "../hooks/useAccounts";
import { splitParty, usePartyOptions } from "../hooks/useParties";
import { canAnyExpense } from "../permissions";
import SearchableSelect from "../components/SearchableSelect";
import { BillsBar, BillsChip } from "../components/Bills";
import { DepartmentField, DivisionBadge, DivisionFilter } from "../components/Division";
import { PAYMENT_METHODS, RETURN_KINDS, downloadCsv, errorMessage, fmtDate, fmtMoney, kindNoun, methodLabel, rangePresets, returnKindLabel, toInputDate, departmentPayload, departmentText, divisionOf, splitOf } from "../utils/format";
import { ConfirmModal, DateRangeFilter, Drawer, EmptyState, ErrorState, Field, PageHeader, Pagination, Spinner, StatCard, Table, btnGhost, btnPrimary, inputCls, selectCls } from "../components/ui";

const MAX_BILLS = 10; // the API takes no more

const blank = (direction = "in") => ({
  direction,
  party: "",
  invs: [], // the invoices a pay-in is shared between: [{ invoice, amount }]
  expense: "", // the one bill, when opened from a bill
  bills: [{ expense: "", amount: "" }], // the bills a pay-out is applied to
  division: "agency",
  split: null,
  amount: "",
  date: toInputDate(new Date()),
  method: "bank_transfer",
  reference: "",
  notes: "",
  attachments: [],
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
  if (r.bills?.length > 1) return `${r.bills.length} bills: ${r.bills.map((b) => b.expense?.description).filter(Boolean).join(", ")}`;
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

// The bills a saved payment is applied to, as the form's rows
const billRowsOf = (payment) => {
  const rows = payment.bills?.length
    ? payment.bills
    : payment.expense ? [{ expense: payment.expense, amount: payment.amount }] : [];
  return rows.length ? rows.map((b) => ({ expense: b.expense?._id || b.expense, amount: String(b.amount) })) : [{ expense: "", amount: "" }];
};

const chosenRows = (rows) => rows.filter((r) => r.expense);
const sumOf = (rows) => Math.round(chosenRows(rows).reduce((sum, r) => sum + (Number(r.amount) || 0), 0) * 100) / 100;
const chosenInvs = (rows) => (rows || []).filter((r) => r.invoice);
const sumInvs = (rows) => Math.round(chosenInvs(rows).reduce((sum, r) => sum + (Number(r.amount) || 0), 0) * 100) / 100;

// Where the money for several bills belongs: each department's share of what is applied
const departmentOfBills = (rows, billOf) => {
  const bills = chosenRows(rows).map((r) => ({ bill: billOf(r.expense), amount: Number(r.amount) || 0 })).filter((b) => b.bill);
  if (!bills.length) return null;
  if (bills.length === 1) return { division: divisionOf(bills[0].bill), split: splitOf(bills[0].bill) };
  const total = bills.reduce((sum, b) => sum + b.amount, 0);
  if (!(total > 0)) return { division: divisionOf(bills[0].bill), split: splitOf(bills[0].bill) };
  const agency = bills.reduce((sum, b) => {
    const split = splitOf(b.bill);
    return sum + b.amount * (split ? split.agency / 100 : divisionOf(b.bill) === "agency" ? 1 : 0);
  }, 0);
  const a = Math.round((agency / total) * 10000) / 100;
  if (a <= 0) return { division: "academy", split: null };
  if (a >= 100) return { division: "agency", split: null };
  return { division: a >= 50 ? "agency" : "academy", split: { agency: a, academy: Math.round((100 - a) * 100) / 100 } };
};

/**
 * Record, or edit, money in or out.
 *   staff / investor - fixes the party, when opened from that person's page
 *   payment          - a row from the list: the drawer edits it instead
 *   forExpense       - an expense to record a Payment Out for: it is linked as it is saved
 *   partyValue       - a new payment starts with this party picked ("vendor:<id>", "client:<id>", "account:<id>")
 */
export const PaymentDrawer = ({ isOpen, onClose, direction, staff, investor, payment, forExpense, partyValue = "" }) => {
  const { symbol, permissions } = useAccountsContext();
  const create = useCreatePayment();
  const update = useUpdatePayment();
  const updateOnInvoice = useUpdateInvoicePayment();
  const fixedParty = Boolean(staff || investor || payment);
  const partyOptions = usePartyOptions(isOpen && !fixedParty, { investors: true });
  const [form, setForm] = useState(blank());
  const [uploading, setUploading] = useState(false);
  const editing = Boolean(payment);
  // A payment recorded on an invoice is changed through the invoice
  const onInvoiceOnly = payment?.source === "invoice";

  useEffect(() => {
    if (!isOpen) return;
    if (payment) {
      setForm({
        direction: payment.direction,
        party: valueOfRow(payment),
        invs: payment.invoice?._id ? [{ invoice: payment.invoice._id, amount: String(payment.amount) }] : [],
        bills: billRowsOf(payment),
        division: divisionOf(payment),
        split: splitOf(payment),
        amount: String(payment.amount),
        date: toInputDate(payment.date),
        method: payment.method || "bank_transfer",
        reference: payment.reference || "",
        notes: payment.notes || "",
        attachments: payment.attachments || [],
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
        party: staff ? `staff:${staff._id}` : investor ? `investor:${investor._id}` : partyValue,
        division: divisionOf(staff),
      });
    }
    // The ids are enough: the staff and investor objects are re-made on every refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, direction, staff?._id, investor?._id, payment?._id, forExpense?._id, partyValue]);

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
  // What an invoice can take from this payment: its balance, plus this payment's own share
  // when it is already on that invoice
  const roomOf = (i) => (i ? Math.round(((i.balance || 0) + (i._id === payment?.invoice?._id ? Number(payment.amount) || 0 : 0)) * 100) / 100 : 0);
  // An invoice is told apart by its date and what is due on it
  const invoiceOptionOf = (i) => ({
    value: i._id,
    label: fmtDate(i.issueDate),
    hint: [i._id === payment?.invoice?._id ? "Applied now" : null, `${fmtMoney(roomOf(i), i.currencySymbol || symbol)} due`].filter(Boolean).join(" · "),
  });
  const invoiceOptions = openInvoices.map(invoiceOptionOf);
  const invRows = chosenInvs(form.invs);
  const invoicesTotal = sumInvs(form.invs);
  // Ticking invoices in the list: each new one takes what it is owed, but once the amount was
  // typed, no more than the payment has left
  const setInvoices = (ids) => setForm((f) => {
    const before = sumInvs(f.invs);
    // The amount follows the invoices while it was blank or just their total. A saved payment's
    // amount is money already received, so there it stays put.
    const follows = !editing && (!f.amount || Number(f.amount) === before);
    const invs = f.invs.filter((r) => ids.includes(r.invoice));
    for (const id of ids) {
      if (invs.some((r) => r.invoice === id)) continue;
      const inv = openInvoices.find((i) => i._id === id);
      const left = !follows && Number(f.amount) > 0 ? Math.max(Number(f.amount) - sumInvs(invs), 0) : Infinity;
      const share = Math.min(roomOf(inv), left);
      invs.push({ invoice: id, amount: share > 0 && Number.isFinite(share) ? String(Math.round(share * 100) / 100) : "" });
    }
    const after = sumInvs(invs);
    return { ...f, invs, amount: follows && after > 0 ? String(after) : f.amount };
  });
  const setInvAmount = (id, amount) => setForm((f) => {
    const before = sumInvs(f.invs);
    const follows = !editing && (!f.amount || Number(f.amount) === before);
    const invs = f.invs.map((r) => (r.invoice === id ? { ...r, amount } : r));
    const after = sumInvs(invs);
    return { ...f, invs, amount: follows && after > 0 ? String(after) : f.amount };
  });
  // Typing the amount moves a single invoice's share with it, up to what that invoice can take,
  // so 25,000 against an invoice of 18,500 leaves 6,500 as an advance
  const setAmount = (amount) => setForm((f) => {
    const one = chosenInvs(f.invs);
    if (one.length !== 1 || Number(one[0].amount) !== Number(f.amount) || !(Number(amount) > 0)) return { ...f, amount };
    const inv = openInvoices.find((i) => i._id === one[0].invoice);
    const share = inv ? Math.min(Number(amount), roomOf(inv)) : Number(amount);
    return { ...f, amount, invs: f.invs.map((r) => (r.invoice === one[0].invoice ? { ...r, amount: String(Math.round(share * 100) / 100) } : r)) };
  });
  // Money held back as an advance, when the invoices take less than was received
  const advanceLeft = invRows.length ? Math.round((Number(form.amount) - invoicesTotal) * 100) / 100 : 0;
  // One invoice taking all of it decides the department; an advance left over needs one chosen
  const chosenInvoice = invRows.length === 1 ? openInvoices.find((i) => i._id === invRows[0].invoice) : null;
  const invoiceChosen = invRows.length === 1 && !(advanceLeft > 0.009);

  // Money paid out can settle one of that party's unpaid expenses
  const payee = form.party && !isInvestor ? party : null;
  const canApplyExpense = !isIn && !!payee && canAnyExpense(permissions, "Edit") && !forExpense;
  const { data: expenseData } = useOpenExpenses(payee, isOpen && canApplyExpense);
  const openExpenses = expenseData?.expenses || [];
  const billOptions = (x) => ({
    value: x._id,
    label: x.description,
    hint: [x.paidByHand ? "Marked paid" : null, x.kind && x.kind !== "expense" ? kindNoun(x) : null, `${fmtMoney(x.balance, symbol)} due`, x.billNumber, fmtDate(x.date)].filter(Boolean).join(" · "),
  });
  // Bills this payment is already on may be fully covered, so they are not in the open list
  const appliedNow = (payment?.bills?.length ? payment.bills : payment?.expense ? [{ expense: payment.expense }] : []).map((b) => b.expense).filter(Boolean);
  const billOf = (id) => openExpenses.find((x) => x._id === id) || appliedNow.find((x) => x._id === id) || (forExpense && forExpense._id === id ? forExpense : null);
  const optionsFor = (index) => {
    // A bill can be on the list once
    const taken = new Set(form.bills.filter((_, i) => i !== index).map((r) => r.expense).filter(Boolean));
    const options = openExpenses.filter((x) => !taken.has(x._id)).map(billOptions);
    for (const x of appliedNow) {
      if (!taken.has(x._id) && !options.some((o) => o.value === x._id)) options.unshift({ value: x._id, label: x.description, hint: "Applied now" });
    }
    return options;
  };
  const setBill = (index, patch) => setForm((f) => {
    const before = sumOf(f.bills);
    // The amount follows the bills while it was blank or just their total
    const follows = !f.amount || Number(f.amount) === before;
    const bills = f.bills.map((r, i) => (i === index ? { ...r, ...patch } : r));
    // A newly chosen bill takes what it is owed; once the amount was typed, no more than the payment has left
    if (patch.expense) {
      const bill = billOf(patch.expense);
      const left = !follows && Number(f.amount) > 0 ? Math.max(Number(f.amount) - sumOf(f.bills.filter((_, i) => i !== index)), 0) : Infinity;
      const owed = bill && bill.balance !== undefined ? bill.balance : 0;
      const share = Math.min(owed, left);
      bills[index] = { ...bills[index], amount: share > 0 && Number.isFinite(share) ? String(Math.round(share * 100) / 100) : bills[index].amount };
    }
    const after = sumOf(bills);
    return { ...f, bills, amount: follows && after > 0 ? String(after) : f.amount };
  });
  const addBill = () => setForm((f) => ({ ...f, bills: [...f.bills, { expense: "", amount: "" }] }));
  const removeBill = (index) => setForm((f) => {
    const bills = f.bills.filter((_, i) => i !== index);
    const before = sumOf(f.bills);
    const after = sumOf(bills);
    return { ...f, bills: bills.length ? bills : [{ expense: "", amount: "" }], amount: Number(f.amount) === before && after > 0 ? String(after) : f.amount };
  });
  const rows = chosenRows(form.bills);
  const chosenExpense = rows.length === 1 ? billOf(rows[0].expense) : null;
  const billsTotal = sumOf(form.bills);

  const chosen = (chosenInvoice && { ...chosenInvoice, balance: roomOf(chosenInvoice) }) || chosenExpense || (forExpense ? { balance: forExpense.balanceDue, ...forExpense } : null);
  // Money for a bill belongs to the bill's department
  const billDept = !onInvoiceOnly && !invoiceChosen && !forExpense && rows.length > 1 ? departmentOfBills(form.bills, billOf) : null;
  const billDivision = billDept
    ? billDept.division
    : onInvoiceOnly || invoiceChosen || form.expense || rows.length ? (chosen ? divisionOf(chosen) : divisionOf(payment)) : null;
  const billSplit = billDept ? billDept.split : billDivision ? splitOf(chosen || payment) : null;
  const chosenSymbol = chosenInvoice?.currencySymbol || symbol;
  const busy = create.isPending || update.isPending || updateOnInvoice.isPending;

  const submit = async (e) => {
    e?.preventDefault();
    if (busy || uploading) return;
    if (!form.party) return toast.error("Choose the party");
    if (!(Number(form.amount) > 0)) return toast.error("Enter an amount greater than zero");
    const returnKind = isInvestor && !isIn ? form.returnKind : undefined;
    // What the bills take must fit in the payment
    const applied = chosenRows(form.bills).map((r) => ({ expense: r.expense, amount: Number(r.amount) }));
    if (!isIn && !forExpense && canApplyExpense) {
      if (applied.some((a) => !(a.amount > 0))) return toast.error("Enter how much of the payment goes to each bill");
      if (new Set(applied.map((a) => a.expense)).size !== applied.length) return toast.error("A bill can only be listed once");
      if (billsTotal > Number(form.amount) + 0.009) return toast.error("The bills add up to more than the payment");
    }
    // Money received can be shared between several of the client's invoices
    const shares = chosenInvs(form.invs).map((r) => ({ invoice: r.invoice, amount: Number(r.amount) }));
    if (isIn && clientId && !onInvoiceOnly && shares.length) {
      if (shares.some((a) => !(a.amount > 0))) return toast.error("Enter how much of the payment goes to each invoice");
      if (new Set(shares.map((a) => a.invoice)).size !== shares.length) return toast.error("An invoice can only be listed once");
      if (invoicesTotal > Number(form.amount) + 0.009) return toast.error("The invoices add up to more than the payment");
      const over = shares.find((a) => {
        const inv = openInvoices.find((i) => i._id === a.invoice);
        return inv && a.amount > roomOf(inv) + 0.009;
      });
      if (over) {
        const inv = openInvoices.find((i) => i._id === over.invoice);
        return toast.error(`More than the ${fmtMoney(roomOf(inv), inv.currencySymbol || symbol)} due on the invoice of ${fmtDate(inv.issueDate)}`);
      }
    }
    try {
      if (editing) {
        const fields = { amount: Number(form.amount), date: form.date, method: form.method, reference: form.reference, notes: form.notes, attachments: form.attachments };
        if (onInvoiceOnly) {
          await updateOnInvoice.mutateAsync({ id: payment.invoice._id, paymentId: payment._id, data: fields });
        } else {
          const data = { ...fields, returnKind };
          if (!billDivision) Object.assign(data, departmentPayload(form.division, form.split));
          // Only what changed: the link is left alone otherwise. The invoices take their shares;
          // any other invoice becomes a payment of its own, and money left over an advance.
          if (isIn && clientId) {
            const before = payment.invoice?._id ? `${payment.invoice._id}:${Number(payment.amount)}` : "";
            const after = shares.map((a) => `${a.invoice}:${a.amount}`).join("|");
            if (before !== after || Number(form.amount) !== Number(payment.amount)) data.invoices = shares;
          }
          if (canApplyExpense) {
            const before = billRowsOf(payment).filter((r) => r.expense).map((r) => `${r.expense}:${Number(r.amount)}`).join("|");
            const after = applied.map((a) => `${a.expense}:${a.amount}`).join("|");
            if (before !== after) data.applied = applied;
          }
          await update.mutateAsync({ id: payment._id, data });
        }
      } else {
        await create.mutateAsync({
          ...form,
          party: undefined,
          ...party,
          amount: Number(form.amount),
          ...(billDivision ? { division: billDivision } : departmentPayload(form.division, form.split)),
          bills: undefined,
          invs: undefined,
          invoices: isIn && clientId && shares.length ? shares : undefined,
          expense: forExpense && !isIn ? form.expense || undefined : undefined,
          applied: canApplyExpense && !isIn && applied.length ? applied : undefined,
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
      pinned={
        <BillsBar
          files={form.attachments}
          onBusy={setUploading}
          max={MAX_BILLS}
          onAdd={(files) => setForm((f) => ({ ...f, attachments: [...f.attachments, ...files].slice(0, MAX_BILLS) }))}
          onRemove={(i) => setForm((f) => ({ ...f, attachments: f.attachments.filter((_, j) => j !== i) }))}
        />
      }
      footer={
        <>
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={submit} disabled={busy || uploading}>{busy ? "Saving…" : saveLabel}</button>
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
                onClick={() => set({ direction: d.value, invs: [], expense: "", bills: [{ expense: "", amount: "" }] })}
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
              onChange={(value) => set({ party: value, invs: [], expense: forExpense ? forExpense._id : "", bills: [{ expense: "", amount: "" }] })}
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
          <Field
            group
            label={editing ? "Applied to invoices" : "Apply to invoices"}
            hint={invRows.length ? undefined : "Leave empty to keep it as an advance. Tick as many invoices as this payment covers, and change the amounts to pay an invoice in part."}
          >
            <div className="space-y-2" role="group" aria-label="Invoices this payment is applied to">
              <SearchableSelect
                multiple
                value={invRows.map((r) => r.invoice)}
                onChange={setInvoices}
                options={invoiceOptions}
                placeholder="Not for an invoice (advance)"
                summary={(v) => `${v.length} invoice${v.length === 1 ? "" : "s"} selected`}
                searchPlaceholder="Search by date or amount…"
                clearLabel="Not for an invoice (advance)"
                emptyText="No unpaid invoices for this client"
              />
              {invRows.map((row) => {
                const inv = openInvoices.find((i) => i._id === row.invoice);
                return (
                  <div key={row.invoice} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800">{inv ? fmtDate(inv.issueDate) : "Invoice"}</p>
                      {inv && <p className="text-xs text-slate-400">{fmtMoney(roomOf(inv), inv.currencySymbol || symbol)} due{Number(row.amount) > 0 && Number(row.amount) < roomOf(inv) - 0.009 ? ` · part paid, ${fmtMoney(roomOf(inv) - Number(row.amount), inv.currencySymbol || symbol)} stays due` : ""}</p>}
                    </div>
                    <input type="number" min="0" step="any" className={`${inputCls} !w-32`} value={row.amount} onChange={(e) => setInvAmount(row.invoice, e.target.value)} aria-label={`Amount for the invoice of ${inv ? fmtDate(inv.issueDate) : ""}`} />
                    <button type="button" className="w-7 h-7 shrink-0 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center" aria-label="Remove invoice" onClick={() => setInvoices(invRows.map((r) => r.invoice).filter((id) => id !== row.invoice))}><FiTrash2 className="w-3.5 h-3.5" /></button>
                  </div>
                );
              })}
              {invRows.length > 0 && Number(form.amount) > 0 && (
                <p className={`text-xs ${invoicesTotal > Number(form.amount) + 0.009 ? "text-red-600" : "text-slate-500"}`}>
                  {fmtMoney(invoicesTotal, symbol)} of {fmtMoney(Number(form.amount), symbol)} goes to invoices
                  {advanceLeft > 0.009 ? ` · ${fmtMoney(advanceLeft, symbol)} is held as an advance` : ""}
                </p>
              )}
              {editing && (invRows.length > 1 || advanceLeft > 0.009) && (
                <p className="text-xs text-slate-400">On save, each other invoice gets a payment of its own (with its own receipt){advanceLeft > 0.009 ? " and the advance is kept as a separate payment you can link to an invoice later" : ""}.</p>
              )}
            </div>
          </Field>
        )}
        {onInvoiceOnly && (
          <Field label="Applied to invoice" hint="Recorded on the invoice, so it is edited here and there together">
            <input className={inputCls} value={payment.invoice.number} disabled />
          </Field>
        )}

        {canApplyExpense && (
          <Field
            group
            label={editing ? "Applied to bills" : "Apply to bills"}
            hint={rows.length ? undefined : "Leave empty to record the money only. Costs reach reports through Expenses and Purchases. One payment can pay several bills."}
          >
            <div className="space-y-2" role="group" aria-label="Bills this payment is applied to">
              {form.bills.map((row, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <SearchableSelect
                      value={row.expense}
                      onChange={(expense) => setBill(index, { expense })}
                      options={optionsFor(index)}
                      placeholder={index === 0 ? "Not for a bill" : "Choose another bill"}
                      searchPlaceholder="Search bills…"
                      clearLabel={index === 0 ? "Not for a bill" : "No bill"}
                      emptyText={staff ? "No unpaid expenses for this person" : "No unpaid bills for this party"}
                    />
                  </div>
                  {row.expense && (
                    <input type="number" min="0" step="any" className={`${inputCls} !w-28`} value={row.amount} onChange={(e) => setBill(index, { amount: e.target.value })} aria-label={`Amount for ${billOf(row.expense)?.description || "bill"}`} />
                  )}
                  {(form.bills.length > 1 || row.expense) && (
                    <button type="button" className="w-7 h-7 shrink-0 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center" aria-label="Remove bill" onClick={() => removeBill(index)}><FiTrash2 className="w-3.5 h-3.5" /></button>
                  )}
                </div>
              ))}
              {rows.length > 0 && form.bills.every((r) => r.expense) && (
                <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-[#3F8CFF] hover:underline" onClick={addBill}><FiPlus /> Add another bill</button>
              )}
              {rows.length > 0 && Number(form.amount) > 0 && (
                <p className={`text-xs ${billsTotal > Number(form.amount) + 0.009 ? "text-red-600" : "text-slate-500"}`}>
                  {fmtMoney(billsTotal, symbol)} of {fmtMoney(Number(form.amount), symbol)} goes to bills
                  {billsTotal < Number(form.amount) - 0.009 ? ` · ${fmtMoney(Number(form.amount) - billsTotal, symbol)} stays as a cash record only` : ""}
                </p>
              )}
            </div>
          </Field>
        )}
        {forExpense && (
          <Field label="For the bill" hint={`${fmtMoney(forExpense.balanceDue ?? 0, symbol)} still to pay`}>
            <input className={inputCls} value={`${kindNoun(forExpense)}: ${forExpense.description}`} disabled />
          </Field>
        )}
        <Field label="Department" required hint={billDivision ? "Taken from the bill chosen above" : invRows.length ? (advanceLeft > 0.009 ? "Each invoice keeps its own department. This is for the money held as an advance" : "Each invoice keeps its own department") : form.split ? undefined : "Money for both departments can be split between them"}>
          <DepartmentField
            value={billDivision ? { division: billDivision, split: billSplit } : { division: form.division, split: form.split }}
            onChange={(dept) => set(dept)}
            total={Number(form.amount) || 0}
            symbol={symbol}
            disabled={!!billDivision || (invRows.length > 0 && !(advanceLeft > 0.009))}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required hint={chosen && chosen.balance !== undefined ? `Balance due ${fmtMoney(chosen.balance, chosenSymbol)}` : undefined}>
            <input type="number" min="0" step="any" className={inputCls} value={form.amount} onChange={(e) => setAmount(e.target.value)} />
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
      ...(data?.payments || []).map((p) => [toInputDate(p.date), departmentText(p), partyOf(p).name, partyType(p), statusLabel(p), p.amount, methodLabel(p.method), p.reference, p.invoice?.number || "", (p.bills?.length ? p.bills.map((b) => b.expense?.description).filter(Boolean).join("; ") : p.expense?.description) || "", p.receiptNumber, p.notes]),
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
                    <BillsChip files={r.attachments} />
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
        message={toDelete ? `${toDelete.direction === "in" ? "Pay in" : "Pay out"} of ${fmtMoney(toDelete.amount, symbol)} for ${partyOf(toDelete).name}${toDelete.invoice ? ` will be removed, and taken off invoice ${toDelete.invoice.number}` : toDelete.bills?.length > 1 ? ` will be removed from ${toDelete.bills.length} bills (${toDelete.bills.map((b) => b.expense?.description).filter(Boolean).join(", ")}). Any it had closed become unpaid again` : toDelete.expense ? ` will be removed from the ${kindNoun(toDelete.expense).toLowerCase()} "${toDelete.expense.description}". If this payment had closed it, it becomes unpaid again` : " will be removed"}.` : ""}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutateAsync(toDelete._id).then(() => setToDelete(null)).catch(() => setToDelete(null))}
      />
    </div>
  );
};

export default Payments;
