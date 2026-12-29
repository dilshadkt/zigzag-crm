import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiCheckSquare, FiPlus } from "react-icons/fi";
import { ConfirmModal, EmptyState, ErrorState, Pagination, SegmentedTabs, Spinner, StatusBadge, btnPrimary, btnSmall, inputCls } from "../accounts/components/ui";
import RequestDrawer from "./RequestDrawer";
import RequestForm from "./RequestForm";
import { useMyRequests, useReviewRequests, useWithdrawRequest } from "./api";
import { REQUEST_STATUS, dayText, kindLabel } from "./utils";

const RequestCard = ({ request: r, showPerson, onOpen, onEdit, onWithdraw }) => (
  <li className="border border-slate-100 rounded-2xl p-4">
    <div className="flex items-start justify-between gap-3">
      <button type="button" className="min-w-0 text-left group" onClick={onOpen}>
        <span className="block text-sm font-bold text-slate-800 break-words group-hover:text-[#3F8CFF]">{r.title}</span>
        <span className="block text-xs text-slate-500 mt-0.5">
          {[showPerson && r.requesterName, kindLabel(r.kind), r.targetTask && `in "${r.targetTask.title}"`, `due ${dayText(r.dueDay)}`].filter(Boolean).join(" · ")}
        </span>
      </button>
      <StatusBadge status={r.status} map={REQUEST_STATUS} />
    </div>
    {r.reviewNote && <p className={`mt-2 text-xs rounded-lg px-3 py-2 break-words ${r.status === "rejected" ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-600"}`}>{r.status === "rejected" ? "Reason" : "Note"}: {r.reviewNote}</p>}
    <div className="mt-3 flex gap-2">
      <button className={btnSmall} onClick={onOpen}>{showPerson && r.status === "pending" ? "Review" : "View"}</button>
      {!showPerson && r.status === "pending" && (
        <>
          <button className={btnSmall} onClick={onEdit}>Edit</button>
          <button className={btnSmall} onClick={onWithdraw}>Withdraw</button>
        </>
      )}
    </div>
  </li>
);

/** Every staff member asks for tasks here; those who may decide get a second tab. */
const TaskRequests = () => {
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("pending");
  const [form, setForm] = useState({ open: false, request: null });
  const [toWithdraw, setToWithdraw] = useState(null);
  const withdraw = useWithdrawRequest();
  const review = useReviewRequests({ status, page });
  const canReview = Boolean(review.data?.canReview);
  const reviewing = params.get("view") === "review" && (canReview || review.isLoading);
  const mine = useMyRequests(reviewing ? 1 : page);
  const { data, isLoading, isError, error, refetch } = reviewing ? review : mine;

  const go = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next, { replace: true });
  };
  const add = <button className={btnPrimary} onClick={() => setForm({ open: true, request: null })}><FiPlus /> Request a task</button>;

  return (
    <section className="rounded-2xl bg-white h-full overflow-auto p-4 md:p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Task requests</h2>
            <p className="text-xs text-slate-500 mt-0.5">Work nobody has given you yet. Ask for it here and it becomes a task once approved.</p>
          </div>
          {add}
        </div>
        {canReview && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <SegmentedTabs
              tabs={[{ value: "mine", label: "My requests" }, { value: "review", label: "To approve", count: review.data.toDecide }]}
              value={reviewing ? "review" : "mine"}
              onChange={(value) => { setPage(1); go({ view: value === "review" ? "review" : "" }); }}
            />
            {reviewing && (
              <select className={`${inputCls} !w-auto`} aria-label="Status" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
                {["pending", "approved", "linked", "rejected"].map((s) => <option key={s} value={s}>{REQUEST_STATUS[s].label}</option>)}
              </select>
            )}
          </div>
        )}
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.requests.length === 0 ? (
          reviewing ? (
            <EmptyState icon={FiCheckSquare} title={status === "pending" ? "Nothing waiting for you" : "No requests here"} />
          ) : (
            <EmptyState icon={FiCheckSquare} title="No requests yet" text="Doing something that is not in your tasks? Send it here, so the work is planned and counted." />
          )
        ) : (
          <>
            <ul className="space-y-3">
              {data.requests.map((r) => (
                <RequestCard key={r._id} request={r} showPerson={reviewing} onOpen={() => go({ id: r._id })} onEdit={() => setForm({ open: true, request: r })} onWithdraw={() => setToWithdraw(r)} />
              ))}
            </ul>
            <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
          </>
        )}
      </div>
      <RequestDrawer id={params.get("id")} onClose={() => go({ id: "" })} />
      <RequestForm isOpen={form.open} request={form.request} onClose={() => setForm({ open: false, request: null })} />
      <ConfirmModal
        isOpen={Boolean(toWithdraw)}
        onClose={() => setToWithdraw(null)}
        title="Withdraw this request?"
        message={toWithdraw ? `"${toWithdraw.title}" will no longer wait for approval.` : ""}
        confirmLabel="Withdraw"
        danger
        busy={withdraw.isPending}
        onConfirm={() => withdraw.mutateAsync(toWithdraw._id).then(() => setToWithdraw(null)).catch(() => {})}
      />
    </section>
  );
};

export default TaskRequests;
