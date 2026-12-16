import React from "react";
import Modal from "../../../components/shared/modal";
import { useAccountsContext } from "../context";
import { useLinkablePayments, useUpdatePayment } from "../hooks/useAccounts";
import { fmtDate, fmtMoney, methodLabel } from "../utils/format";
import { Spinner, btnSmall } from "./ui";

/**
 * Ties a payment that already exists to a bill:
 *   expense - a Payment Out the same party was paid, for an expense or purchase
 *   invoice - a Payment In the client made, for a sales bill
 * Only payments with money not yet on a bill are listed. A payment bigger than what is due is
 * applied in part: the rest stays unlinked (for a pay-in, as the client's advance).
 */
const LinkPaymentModal = ({ isOpen, onClose, expense, invoice }) => {
  const { symbol } = useAccountsContext();
  const target = expense ? { expense: expense._id } : invoice ? { invoice: invoice._id } : null;
  const { data, isLoading, isError, error } = useLinkablePayments(target, isOpen);
  const link = useUpdatePayment(expense ? "Payment linked to the bill" : "Payment applied to the invoice");
  const isOut = Boolean(expense);
  const currency = invoice?.currencySymbol || symbol;
  const payments = data?.payments || [];

  const pick = async (payment) => {
    try {
      // A payment already on other bills adds this one with what it has left
      await link.mutateAsync({ id: payment._id, data: expense ? { linkExpense: { expense: expense._id, amount: payment.apply } } : { invoices: [{ invoice: invoice._id, amount: payment.apply }] } });
      onClose();
    } catch {
      // the mutation hook already showed the error
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isOut ? "Link a Payment Out" : "Link a Payment In"} maxWidth="sm:max-w-xl">
      <div className="pt-3 space-y-3">
        <p className="text-sm text-slate-600">
          {isOut
            ? `Choose a payment already made to ${expense.vendorRef?.name || expense.vendor || "the same party"} to count towards “${expense.description}”.`
            : `Choose a payment the client already made to apply to invoice ${invoice.number}.`}
          {data && <> Up to <strong>{fmtMoney(data.room, currency)}</strong> can be linked.</>}
          {isOut ? " A payment can also be shared between bills: what is left of it counts here." : " A bigger payment is applied in part, and the rest stays as an advance."}
        </p>
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <p className="text-sm text-red-600" role="alert">{error?.response?.data?.message || "The payments could not be loaded."}</p>
        ) : payments.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            {isOut
              ? "No payment out has money left for this bill. Record one for it, or free some of an existing payment by taking it off another bill."
              : data?.room > 0.009 ? "This client has no advance that is not yet on an invoice. Record one under Payments." : "Nothing is due on this invoice."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 max-h-[50vh] overflow-y-auto" aria-label="Payments that can be linked">
            {payments.map((p) => (
              <li key={p._id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{p.party?.name}</p>
                  <p className="text-xs text-slate-500">
                    {[fmtDate(p.date), methodLabel(p.method), p.reference, p.receiptNumber].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-right text-sm font-semibold ${isOut ? "text-amber-600" : "text-emerald-600"}`}>
                    {fmtMoney(p.apply ?? p.amount, currency)}
                    {p.amount - (p.apply ?? p.amount) > 0.009 && <span className="block text-[11px] font-normal text-slate-400">of {fmtMoney(p.amount, currency)} payment</span>}
                  </span>
                  <button type="button" className={btnSmall} disabled={link.isPending} onClick={() => pick(p)} aria-label={`Link ${fmtMoney(p.apply ?? p.amount, currency)} payment`}>Link</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};

export default LinkPaymentModal;

/**
 * Whether a bill has a Payment Out against it: linked, part linked, or not linked.
 * `expense` carries `total`, `linkedPaid` and `status`.
 */
export const paymentLinkState = (expense) => {
  const paid = Number(expense.linkedPaid) || 0;
  if (paid > 0 && paid >= expense.total - 0.009) return "linked";
  return paid > 0 ? "part" : "none";
};

const CHIP = {
  linked: "bg-emerald-50 text-emerald-700",
  part: "bg-amber-50 text-amber-700",
  none: "bg-slate-100 text-slate-500",
};

export const PaymentLinkChip = ({ expense, symbol = "₹", detail = false }) => {
  // Part or all of it set off against a sales invoice to the same person (no money moved)
  const setOff = (expense.setOffs || []).reduce((sum, s) => sum + (s.amount || 0), 0);
  const paid = Number(expense.linkedPaid) || 0;
  const state = setOff > 0 ? (paid + setOff >= expense.total - 0.009 ? "linked" : "part") : paymentLinkState(expense);
  const label = setOff > 0
    ? state === "linked"
      ? paid > 0 ? "Paid and set off" : "Set off against invoice"
      : `Part settled · ${fmtMoney(paid + setOff, symbol)} of ${fmtMoney(expense.total, symbol)}`
    : state === "linked" ? "Payment Out linked" : state === "part" ? `Part linked · ${fmtMoney(expense.linkedPaid, symbol)} of ${fmtMoney(expense.total, symbol)}` : "No Payment Out linked";
  return (
    <span className={`inline-flex items-center whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full ${CHIP[state]}`} title={detail ? undefined : label} data-link-state={state}>
      {label}
    </span>
  );
};
