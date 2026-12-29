import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useAccountsContext } from "../context";
import { useApproveExpenseRequest, useClientLookup, useExpenseRequests, useRejectExpenseRequest } from "../hooks/useAccounts";
import { REQUEST_STATE, departmentPayload, fmtDate, fmtMoney, requestTypeLabel, toInputDate } from "../utils/format";
import { BillTiles, BillsChip } from "./Bills";
import { DepartmentField } from "./Division";
import SearchableSelect from "./SearchableSelect";
import { ConfirmModal, Drawer, EmptyState, ErrorState, Field, PageHeader, Pagination, Spinner, StatusBadge, Table, btnDanger, btnPrimary, btnSmall, inputCls, selectCls } from "./ui";

const FILTERS = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "", label: "All requests" },
];

// The company's own category that fits what the employee chose, if there is one
const CATEGORY_WORDS = {
  transport: /transport|travel|fuel|taxi/i,
  shoot: /shoot|production/i,
  food: /food|refreshment|meal/i,
  materials: /material|suppl/i,
  other: /misc|other/i,
};
const guessCategory = (type, categories) => categories.find((c) => CATEGORY_WORDS[type]?.test(c)) || "";
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const Detail = ({ label, children }) => (
  <div>
    <dt className="text-[11px] font-semibold text-slate-400">{label}</dt>
    <dd className="text-sm text-slate-800 break-words">{children}</dd>
  </div>
);

const ReviewDrawer = ({ request, onClose, onRefused }) => {
  const { settings, symbol } = useAccountsContext();
  const approve = useApproveExpenseRequest();
  const reject = useRejectExpenseRequest();
  const { data: clientData } = useClientLookup(!!request);
  const [form, setForm] = useState({});
  const [rejecting, setRejecting] = useState(false);
  const categories = settings?.expenseCategories || [];
  const clients = clientData?.clients || [];
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!request) return;
    setForm({
      category: guessCategory(request.type, settings?.expenseCategories || []),
      amount: String(request.amount),
      date: toInputDate(request.date),
      division: request.division,
      split: null,
      // undefined until chosen, so a client named by the employee can fill in once the list has loaded
      project: undefined,
      note: "",
    });
    // Refilled only when another request is opened, not when the lists refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?._id]);

  if (!request) return null;
  const named = request.clientName ? clients.find((c) => same(c.name, request.clientName))?._id : "";
  const project = form.project ?? named ?? "";
  const amount = Number(form.amount);

  const submit = (e) => {
    e.preventDefault();
    if (approve.isPending) return;
    if (!form.category) return toast.error("Choose a category");
    if (!(amount > 0) || !form.date) return toast.error("Enter the amount and the date");
    const data = { category: form.category, amount, date: form.date, project: project || null, note: form.note, seen: request.updatedAt, ...departmentPayload(form.division, form.split) };
    // A failure is shown by the mutation itself. The list reloads, since the request may have changed.
    approve.mutateAsync({ id: request._id, data }).then(onClose).catch(onRefused);
  };

  return (
    <>
      <Drawer
        isOpen
        onClose={onClose}
        title={request.description}
        subtitle={`${request.employeeName} · ${fmtMoney(request.amount, symbol)}`}
        footer={request.canDecide && (
          <>
            <button className={btnDanger} onClick={() => setRejecting(true)} disabled={approve.isPending}>Reject</button>
            <button className={btnPrimary} onClick={submit} disabled={approve.isPending}>{approve.isPending ? "Approving…" : "Approve"}</button>
          </>
        )}
      >
        <div className="space-y-4">
          <BillTiles files={request.attachments} />
          {!request.attachments.length && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">No bill attached.</p>}
          <dl className="grid grid-cols-2 gap-3">
            <Detail label="Type">{requestTypeLabel(request.type)}</Detail>
            <Detail label="Money">{request.alreadyPaid ? "Employee already paid" : "Needed first"}</Detail>
            <Detail label={request.alreadyPaid ? "Paid on" : "Needed on"}>{fmtDate(request.date)}</Detail>
            <Detail label="Asked on">{fmtDate(request.createdAt)}</Detail>
            {request.clientName && <Detail label="Client, as typed">{request.clientName}</Detail>}
          </dl>
          {request.notes && <p className="text-sm text-slate-600 bg-slate-50 rounded-lg px-3 py-2 whitespace-pre-wrap break-words">{request.notes}</p>}

          {request.status !== "pending" && (
            <div className="rounded-xl border border-slate-100 p-3 text-sm text-slate-600 space-y-1">
              <StatusBadge status={request.state} map={REQUEST_STATE} />
              {request.approvedAmount !== null && <p>{fmtMoney(request.approvedAmount, symbol)} approved.</p>}
              {request.reviewedBy && <p>By {[request.reviewedBy.firstName, request.reviewedBy.lastName].filter(Boolean).join(" ")} on {fmtDate(request.reviewedAt)}</p>}
              {request.reviewNote && <p className="break-words">{request.reviewNote}</p>}
            </div>
          )}
          {request.status === "pending" && !request.canDecide && <p className="text-xs text-slate-500">You can see this request, but someone else has to decide on it.</p>}

          {request.canDecide && (
            <form onSubmit={submit} className="space-y-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">Approving adds this to Expenses as unpaid, to be paid to {request.employeeName}. If a shop is to be paid instead, change the party on the expense afterwards.</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category" required>
                  <select className={selectCls} value={form.category || ""} onChange={(e) => set({ category: e.target.value })}>
                    <option value="">Choose category</option>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Amount to approve" required>
                  <input type="number" min="0" step="any" className={inputCls} value={form.amount ?? ""} onChange={(e) => set({ amount: e.target.value })} />
                </Field>
                <Field label="Expense date" required>
                  <input type="date" className={inputCls} value={form.date || ""} onChange={(e) => set({ date: e.target.value })} />
                </Field>
                <Field label="Charge to client" group>
                  <SearchableSelect
                    value={project}
                    onChange={(next) => set({ project: next })}
                    options={clients.map((c) => ({ value: c._id, label: c.name }))}
                    placeholder="No client"
                    searchPlaceholder="Search clients…"
                    clearLabel="No client"
                    emptyText="No client found"
                  />
                </Field>
              </div>
              <Field label="Department" required group>
                <DepartmentField value={{ division: form.division || "agency", split: form.split || null }} onChange={set} total={amount || 0} symbol={symbol} />
              </Field>
              <Field label="Note to the employee"><textarea className={inputCls} rows={2} maxLength={1000} value={form.note || ""} onChange={(e) => set({ note: e.target.value })} /></Field>
            </form>
          )}
        </div>
      </Drawer>
      <ConfirmModal
        isOpen={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject this request?"
        confirmLabel="Reject"
        danger
        reasonLabel="Reason (the employee sees this)"
        reasonRequired
        busy={reject.isPending}
        onConfirm={(reason) => reject.mutateAsync({ id: request._id, reason }).then(() => { setRejecting(false); onClose(); }).catch(onRefused)}
      />
    </>
  );
};

/** What employees asked to be paid. Nothing here counts as an expense until it is approved. */
const ExpenseRequests = ({ tabs }) => {
  const { symbol } = useAccountsContext();
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { data, isLoading, isError, error, refetch } = useExpenseRequests({ status, page });

  return (
    <div>
      <PageHeader title="Expense requests" subtitle="What employees asked to be paid. Nothing here counts as an expense until you approve it." />
      {tabs}
      <div className="bg-white border border-slate-100 rounded-2xl">
        <div className="p-4 border-b border-slate-100">
          <select className={`${selectCls} !w-auto`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Request status">
            {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <>
            <Table
              rows={data.requests}
              onRowClick={setOpen}
              empty={<EmptyState title={status === "pending" ? "No requests waiting" : "No requests here"} text="Employees send them from My Expenses in the sidebar." />}
              columns={[
                { key: "asked", title: "Asked", render: (r) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(r.createdAt)}</span> },
                { key: "who", title: "Employee", render: (r) => <span className="font-semibold text-slate-800">{r.employeeName}</span> },
                { key: "what", title: "For", render: (r) => (
                  <div>
                    <p className="text-slate-800">{r.description}</p>
                    <p className="text-xs text-slate-400">{[requestTypeLabel(r.type), fmtDate(r.date), r.clientName, r.alreadyPaid ? "already paid" : "needed first"].filter(Boolean).join(" · ")}</p>
                    {/* Clicks in the bill viewer must not open the row behind it */}
                    <span onClick={(e) => e.stopPropagation()}><BillsChip files={r.attachments} /></span>
                  </div>
                ) },
                { key: "state", title: "Status", render: (r) => <StatusBadge status={r.state} map={REQUEST_STATE} /> },
                { key: "amount", title: "Amount", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.approvedAmount ?? r.amount, symbol)}</span> },
                { key: "act", title: "", align: "right", render: (r) => <button className={r.canDecide ? btnSmall : `${btnSmall} !border-transparent`} aria-label={`${r.canDecide ? "Review" : "View"} ${r.description}`} onClick={(e) => { e.stopPropagation(); setOpen(r); }}>{r.canDecide ? "Review" : "View"}</button> },
              ]}
            />
            <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
          </>
        )}
      </div>
      <ReviewDrawer request={open} onClose={() => setOpen(null)} onRefused={() => refetch()} />
    </div>
  );
};

export default ExpenseRequests;
