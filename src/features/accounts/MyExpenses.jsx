import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { FiCreditCard, FiPlus } from "react-icons/fi";
import { useAddExpenseRequestBills, useMyExpenseRequests, useSaveExpenseRequest, useWithdrawExpenseRequest } from "./hooks/useAccounts";
import { REQUEST_STATE, REQUEST_TYPES, fmtDate, fmtMoney, requestTypeLabel, toInputDate } from "./utils/format";
import { BillTiles, BillsChip } from "./components/Bills";
import BillsUpload from "./components/BillsUpload";
import { ConfirmModal, Drawer, EmptyState, ErrorState, Field, Pagination, Spinner, StatusBadge, btnGhost, btnPrimary, btnSmall, inputCls } from "./components/ui";

const MAX_BILLS = 10;
const blank = () => ({ type: "transport", description: "", amount: "", date: toInputDate(new Date()), alreadyPaid: true, clientName: "", notes: "", attachments: [] });
const formFor = (r) => ({ ...blank(), ...Object.fromEntries(Object.keys(blank()).map((k) => [k, r[k]])), amount: String(r.amount), date: toInputDate(r.date) });

const chipCls = (on) =>
  `px-3 py-2 rounded-xl border text-sm font-semibold transition-colors ${on ? "bg-[#ECF3FF] text-[#3F8CFF] border-[#3F8CFF]/40" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`;

const RequestDrawer = ({ isOpen, request, onClose }) => {
  const save = useSaveExpenseRequest();
  const [form, setForm] = useState(blank());
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (isOpen) setForm(request ? formFor(request) : blank());
  }, [isOpen, request]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    if (save.isPending || uploading) return;
    if (!form.description.trim() || !(Number(form.amount) > 0) || !form.date) {
      toast.error("Enter what it is for, the amount and the date");
      return;
    }
    // A failure is shown by the mutation itself; the form stays open to try again
    save.mutateAsync({ id: request?._id, data: { ...form, amount: Number(form.amount) } }).then(onClose).catch(() => {});
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={request ? "Edit request" : "Request an expense"}
      subtitle="Accounts will approve or reject it, and you'll be told either way."
      footer={
        <>
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={submit} disabled={save.isPending || uploading}>{save.isPending ? "Sending…" : request ? "Save changes" : "Send request"}</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Type" required group>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Type">
            {REQUEST_TYPES.map((t) => (
              <button key={t.value} type="button" aria-pressed={form.type === t.value} className={chipCls(form.type === t.value)} onClick={() => set({ type: t.value })}>{t.label}</button>
            ))}
          </div>
        </Field>
        <Field label="What is it for?" required>
          <input className={inputCls} maxLength={200} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Taxi to the shoot location" />
        </Field>
        <Field label="Did you already pay?" required group>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Did you already pay?">
            <button type="button" aria-pressed={form.alreadyPaid} className={chipCls(form.alreadyPaid)} onClick={() => set({ alreadyPaid: true })}>Yes, pay me back</button>
            <button type="button" aria-pressed={!form.alreadyPaid} className={chipCls(!form.alreadyPaid)} onClick={() => set({ alreadyPaid: false })}>No, I need the money first</button>
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required hint={form.alreadyPaid ? "The full amount you paid" : "Your best estimate"}>
            <input type="number" min="0" step="any" inputMode="decimal" className={inputCls} value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          </Field>
          <Field label={form.alreadyPaid ? "Date you paid" : "Date you need it"} required>
            <input type="date" max={form.alreadyPaid ? toInputDate(new Date()) : undefined} className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
        </div>
        <Field label="Client" hint="If it was for a client's work">
          <input className={inputCls} maxLength={200} value={form.clientName} onChange={(e) => set({ clientName: e.target.value })} />
        </Field>
        <Field label="Bills" group hint={form.alreadyPaid ? "A photo or PDF of the bill helps it get approved" : "You can add the bill after it is approved"}>
          <div className="space-y-2">
            <BillTiles files={form.attachments} onRemove={(i) => set({ attachments: form.attachments.filter((_, j) => j !== i) })} />
            <BillsUpload onBusy={setUploading} disabled={form.attachments.length >= MAX_BILLS} onAdd={(files) => setForm((f) => ({ ...f, attachments: [...f.attachments, ...files].slice(0, MAX_BILLS) }))} />
          </div>
        </Field>
        <Field label="Notes"><textarea className={inputCls} rows={2} maxLength={1000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </form>
    </Drawer>
  );
};

const RequestCard = ({ request: r, symbol, onEdit, onWithdraw }) => {
  const addBills = useAddExpenseRequestBills();
  const changed = r.approvedAmount !== null && r.approvedAmount !== r.amount;
  return (
    <li className="border border-slate-100 rounded-2xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-800 break-words">{r.description}</p>
          <p className="text-xs text-slate-500 mt-0.5">{[requestTypeLabel(r.type), fmtDate(r.date), r.clientName, r.alreadyPaid ? "You paid" : "Money needed first"].filter(Boolean).join(" · ")}</p>
          <BillsChip files={r.attachments} />
        </div>
        <div className="text-right shrink-0">
          <p className="text-base font-bold text-slate-900 tabular-nums">{fmtMoney(changed ? r.approvedAmount : r.amount, symbol)}</p>
          {changed && <p className="text-[11px] text-slate-400">you asked for {fmtMoney(r.amount, symbol)}</p>}
          <div className="mt-1"><StatusBadge status={r.state} map={REQUEST_STATE} /></div>
          {r.state === "paid" && r.expense?.paidOn && <p className="text-[11px] text-slate-400 mt-0.5">on {fmtDate(r.expense.paidOn)}</p>}
        </div>
      </div>
      {r.reviewNote && <p className={`mt-2 text-xs rounded-lg px-3 py-2 break-words ${r.state === "rejected" ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-600"}`}>{r.state === "rejected" ? "Reason" : "Note from Accounts"}: {r.reviewNote}</p>}
      {r.state === "pending" && (
        <div className="mt-3 flex gap-2">
          <button className={btnSmall} onClick={onEdit}>Edit</button>
          <button className={btnSmall} onClick={onWithdraw}>Withdraw</button>
        </div>
      )}
      {["approved", "paid"].includes(r.state) && r.attachments.length < MAX_BILLS && (
        <div className="mt-3"><BillsUpload label="Add bill" disabled={addBills.isPending} onAdd={(attachments) => addBills.mutate({ id: r._id, attachments })} /></div>
      )}
    </li>
  );
};

/** Every signed-in employee can open this page: it only ever shows their own requests. */
const MyExpenses = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useMyExpenseRequests({ page });
  const withdraw = useWithdrawExpenseRequest();
  const [drawer, setDrawer] = useState({ open: false, request: null });
  const [toWithdraw, setToWithdraw] = useState(null);
  const symbol = data?.currencySymbol || "₹";
  const add = <button className={btnPrimary} onClick={() => setDrawer({ open: true, request: null })}><FiPlus /> Request expense</button>;

  return (
    <section className="rounded-2xl bg-white h-full overflow-auto p-4 md:p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-800">My expenses</h2>
            <p className="text-xs text-slate-500 mt-0.5">Ask for money you spent on work, or need for it. Only you and Accounts see these.</p>
          </div>
          {data?.total > 0 && add}
        </div>
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.total === 0 ? (
          <EmptyState icon={FiCreditCard} title="No requests yet" text="Transport, shoot costs, food, materials: send it here and Accounts will take it from there." action={add} />
        ) : (
          <>
            <ul className="space-y-3">
              {data.requests.map((r) => (
                <RequestCard key={r._id} request={r} symbol={symbol} onEdit={() => setDrawer({ open: true, request: r })} onWithdraw={() => setToWithdraw(r)} />
              ))}
            </ul>
            <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
          </>
        )}
      </div>
      <RequestDrawer isOpen={drawer.open} request={drawer.request} onClose={() => setDrawer({ open: false, request: null })} />
      <ConfirmModal
        isOpen={!!toWithdraw}
        onClose={() => setToWithdraw(null)}
        title="Withdraw this request?"
        message={toWithdraw ? `Accounts will no longer see "${toWithdraw.description}" (${fmtMoney(toWithdraw.amount, symbol)}) as waiting.` : ""}
        confirmLabel="Withdraw"
        danger
        busy={withdraw.isPending}
        onConfirm={() => withdraw.mutateAsync(toWithdraw._id).then(() => setToWithdraw(null)).catch(() => {})}
      />
    </section>
  );
};

export default MyExpenses;
