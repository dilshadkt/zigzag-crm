import React, { useState } from "react";
import { toast } from "react-hot-toast";
import Modal from "../../../components/shared/modal";
import { useAccountsContext } from "../context";
import { useSetExpenseStatus } from "../hooks/useAccounts";
import { fmtDate, fmtMoney, toInputDate } from "../utils/format";
import { Field, btnGhost, btnPrimary, btnSmall, inputCls } from "./ui";

/**
 * Marking an expense, purchase or asset paid, on the date the money went out: that is
 * the date it takes in the Cash and Bank reports. `ask(record)` takes
 * { id, description, total, date }. Render `modal` once on the page.
 */
export const useMarkPaid = () => {
  const { symbol } = useAccountsContext();
  const setStatus = useSetExpenseStatus();
  const [record, setRecord] = useState(null);
  const [paidOn, setPaidOn] = useState("");
  const close = () => setRecord(null);
  const today = toInputDate(new Date());

  const ask = (next) => {
    setRecord(next);
    // Bills are often entered after the event, so their own date is the likely one
    setPaidOn(toInputDate(next.date));
  };

  const submit = (e) => {
    e.preventDefault();
    if (setStatus.isPending) return;
    if (!paidOn) {
      toast.error("Choose the date it was paid");
      return;
    }
    // A failure is shown by the mutation itself; the dialog stays open to try again
    setStatus.mutateAsync({ id: record.id, data: { status: "paid", paidOn } }).then(close).catch(() => {});
  };

  const modal = (
    <Modal isOpen={!!record} onClose={close} title="Mark as paid">
      {record && (
        <form onSubmit={submit} className="pt-4 space-y-3">
          <p className="text-sm text-slate-600">&quot;{record.description}&quot; ({fmtMoney(record.total, symbol)}), dated {fmtDate(record.date)}.</p>
          <Field label="Paid on" required group hint="The date it shows in the Cash and Bank reports">
            <div className="flex items-center gap-2">
              <input type="date" className={inputCls} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} aria-label="Paid on" />
              <button type="button" className={btnSmall} onClick={() => setPaidOn(today)} disabled={paidOn === today}>Today</button>
            </div>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className={btnGhost} onClick={close}>Cancel</button>
            <button type="submit" className={btnPrimary} disabled={setStatus.isPending}>{setStatus.isPending ? "Saving…" : "Mark paid"}</button>
          </div>
        </form>
      )}
    </Modal>
  );

  return { ask, modal };
};
