import React, { useEffect, useState } from "react";
import { FiCalendar, FiCheck, FiPlus, FiX } from "react-icons/fi";
import {
  Card,
  ConfirmModal,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  SegmentedTabs,
  Spinner,
  StatusBadge,
  btnGhost,
  btnPrimary,
  btnSmall,
  inputCls,
  selectCls,
} from "../../accounts/components/ui";
import { useBatch, useCreateLeave, useDecideLeave, useLeaves } from "../hooks/useAcademy";
import { LEAVE_STATUS, fmtDay, fmtDateTime, leaveDays, todayKey } from "../utils";

/** Staff apply for a student, usually approving it at the same time. */
const AddLeaveDrawer = ({ batches, defaultBatch, onClose }) => {
  const create = useCreateLeave();
  const [form, setForm] = useState({ batch: defaultBatch || "", student: "", fromDay: todayKey(), toDay: todayKey(), reason: "", approve: true });
  const { data, isLoading } = useBatch(form.batch);
  const roster = (data?.roster || []).filter((r) => r.student && r.status !== "dropped");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = () =>
    create.mutate(
      { student: form.student, fromDay: form.fromDay, toDay: form.toDay, reason: form.reason, approve: form.approve },
      { onSuccess: onClose }
    );

  return (
    <Drawer
      isOpen
      onClose={onClose}
      title="Add leave for a student"
      subtitle="For a student who asked in person or by phone"
      footer={
        <>
          <button className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button className={btnPrimary} onClick={submit} disabled={!form.student || !form.reason.trim() || create.isPending}>
            {create.isPending ? "Saving…" : form.approve ? "Add and approve" : "Add request"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Batch" required>
          <select className={selectCls} value={form.batch} onChange={(e) => set({ batch: e.target.value, student: "" })}>
            <option value="">Choose a batch</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.courseName} · {b.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Student" required hint={form.batch && !isLoading && !roster.length ? "No students in this batch" : undefined}>
          <select className={selectCls} value={form.student} onChange={(e) => set({ student: e.target.value })} disabled={!form.batch || isLoading}>
            <option value="">{isLoading ? "Loading…" : "Choose a student"}</option>
            {roster.map((r) => (
              <option key={r.student._id} value={r.student._id}>
                {r.student.name} · {r.student.studentId}
              </option>
            ))}
          </select>
        </Field>
        <Field label="From" required>
          <input type="date" className={inputCls} value={form.fromDay} onChange={(e) => set({ fromDay: e.target.value, toDay: form.toDay < e.target.value ? e.target.value : form.toDay })} />
        </Field>
        <Field label="To" required>
          <input type="date" className={inputCls} value={form.toDay} min={form.fromDay} onChange={(e) => set({ toDay: e.target.value })} />
        </Field>
        <Field label="Reason" required className="sm:col-span-2">
          <textarea className={inputCls} rows={3} maxLength={500} value={form.reason} onChange={(e) => set({ reason: e.target.value })} placeholder="e.g. Fever, family function" />
        </Field>
        <label className="sm:col-span-2 flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 accent-[#3F8CFF]" checked={form.approve} onChange={(e) => set({ approve: e.target.checked })} />
          <span>
            <span className="font-semibold">Approve now</span>
            <span className="block text-xs text-slate-400">The student is marked excused on the class days in these dates.</span>
          </span>
        </label>
      </div>
    </Drawer>
  );
};

/** Students' leave requests: approve, reject, or withdraw an approved one. */
const LeaveRequests = ({ batches, batch, canDecide }) => {
  const [status, setStatus] = useState("pending");
  const [scope, setScope] = useState(batch);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(null); // { leave, status }
  const decide = useDecideLeave();
  useEffect(() => setScope(batch), [batch]);

  const { data, isLoading, isError, error, refetch } = useLeaves({ status, batch: scope || undefined });
  const leaves = data?.leaves || [];

  const act = (leave, next, note) => decide.mutate({ id: leave._id, status: next, note }, { onSettled: () => setConfirm(null) });

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            value={status}
            onChange={setStatus}
            tabs={[
              { value: "pending", label: "Waiting", count: data?.pending },
              { value: "approved", label: "Approved" },
              { value: "rejected", label: "Rejected" },
              { value: "all", label: "All" },
            ]}
          />
          <select className={`${selectCls} !w-auto !h-9 !py-0 !text-xs`} value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Batch">
            <option value="">All batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.courseName} · {b.name}
              </option>
            ))}
          </select>
        </div>
        {canDecide && (
          <button className={btnPrimary} onClick={() => setAdding(true)}>
            <FiPlus /> Add leave
          </button>
        )}
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !leaves.length ? (
        <EmptyState
          icon={FiCalendar}
          title={status === "pending" ? "No leave requests waiting" : "No leave here"}
          text="Students ask for leave from their portal. You can also add one for them."
        />
      ) : (
        <ul className="divide-y divide-slate-50">
          {leaves.map((l) => (
            <li key={l._id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3" data-testid="leave-row">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-slate-700">{l.student.name}</p>
                  <span className="text-xs text-slate-400">{l.student.studentId}</span>
                  <StatusBadge status={l.status} map={LEAVE_STATUS} />
                </div>
                <p className="text-sm text-slate-700 mt-0.5">
                  {l.fromDay === l.toDay ? fmtDay(l.fromDay) : `${fmtDay(l.fromDay)} – ${fmtDay(l.toDay)}`}
                  <span className="text-xs text-slate-400"> · {leaveDays(l)} day{leaveDays(l) === 1 ? "" : "s"}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5 whitespace-pre-line">{l.reason}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Asked by {l.requestedByName || "staff"} · {fmtDateTime(l.createdAt)}
                  {l.decidedByName && l.status !== "pending" ? ` · ${LEAVE_STATUS[l.status]?.label} by ${l.decidedByName}` : ""}
                  {l.decisionNote ? ` · "${l.decisionNote}"` : ""}
                </p>
              </div>
              {canDecide && (l.status === "pending" || l.status === "approved") && (
                <div className="flex gap-1.5">
                  {l.status === "pending" && (
                    <button className={`${btnSmall} !border-emerald-500 !text-emerald-700`} onClick={() => act(l, "approved")} disabled={decide.isPending}>
                      <FiCheck /> Approve
                    </button>
                  )}
                  <button className={`${btnSmall} !text-red-600`} onClick={() => setConfirm({ leave: l, status: l.status === "pending" ? "rejected" : "cancelled" })}>
                    <FiX /> {l.status === "pending" ? "Reject" : "Cancel leave"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && <AddLeaveDrawer batches={batches} defaultBatch={scope || batch} onClose={() => setAdding(false)} />}
      <ConfirmModal
        isOpen={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        danger
        title={confirm?.status === "rejected" ? "Reject this leave?" : "Cancel this approved leave?"}
        message={
          confirm?.status === "rejected"
            ? `${confirm?.leave?.student?.name} will see that the request was rejected.`
            : `The excused marks this leave made are removed, so those class days show as not marked again.`
        }
        reasonLabel="Note for the student (optional)"
        confirmLabel={confirm?.status === "rejected" ? "Reject" : "Cancel leave"}
        busy={decide.isPending}
        onConfirm={(note) => act(confirm.leave, confirm.status, note)}
      />
    </Card>
  );
};

export default LeaveRequests;
