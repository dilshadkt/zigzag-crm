import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ConfirmModal, Drawer, ErrorState, Field, Spinner, StatusBadge, btnDanger, btnPrimary, inputCls } from "../accounts/components/ui";
import SimilarWork from "./SimilarWork";
import StagesEditor from "./StagesEditor";
import { useApproveRequest, useLinkRequest, usePeople, useRejectRequest, useRequest, useRequestOptions } from "./api";
import { PRIORITIES, REQUEST_STATUS, dayText, idOf, isStrong, kindLabel, minutesText, personName, taskPath } from "./utils";

const ACTIONS = { sent: "Sent", changed: "Changed", withdrawn: "Withdrawn", approved: "Approved", linked: "Linked to an existing task", rejected: "Rejected" };

const Row = ({ label, children }) =>
  children ? (
    <div className="flex gap-3 text-sm">
      <dt className="w-28 shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-800 break-words whitespace-pre-wrap">{children}</dd>
    </div>
  ) : null;

/** One request. Someone who may decide on it can adjust it and approve, link or reject. */
const RequestDrawer = ({ id, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useRequest(id);
  const request = data?.request;
  const decides = Boolean(data?.canDecide);
  const { data: options } = useRequestOptions(decides);
  const { data: people } = usePeople(decides);
  const approve = useApproveRequest();
  const link = useLinkRequest();
  const reject = useRejectRequest();
  const [draft, setDraft] = useState(null);
  const [separate, setSeparate] = useState(false);
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [refused, setRefused] = useState(null);
  const busy = approve.isPending || link.isPending || reject.isPending;

  const version = request ? `${request._id}:${request.revision}:${request.status}` : "";
  useEffect(() => {
    if (!version) return;
    setSeparate(false);
    setNote("");
    setRefused(null);
    setDraft({
      title: request.title,
      taskCategory: idOf(request.taskCategory),
      startDay: request.startDay,
      dueDay: request.dueDay,
      hours: request.estimateMinutes ? String(Math.round((request.estimateMinutes / 60) * 100) / 100) : "",
      priority: request.priority,
      requiresClientApproval: request.requiresClientApproval,
      stages: request.stages.map((s) => ({ ...s, flowIndex: s.flowIndex ?? null, assignee: idOf(s.assignee) })),
    });
    // Only a new version of the request replaces what the reviewer has typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const matches = refused || data?.matches || [];
  const strong = matches.filter((m) => m.type === "task" && isStrong(m));

  const submit = () => {
    if (strong.length && !separate) {
      toast.error("Link it to the existing task, or tick that it is separate work");
      return;
    }
    const minutes = Math.round(Number(draft.hours) * 60);
    approve
      .mutateAsync({
        id,
        data: {
          revision: request.revision,
          note,
          confirmedMatches: matches.map((m) => m._id),
          ...(draft.title.trim() !== request.title ? { title: draft.title, customTitle: true } : {}),
          taskCategory: draft.taskCategory,
          startDay: draft.startDay,
          dueDay: draft.dueDay,
          priority: draft.priority,
          requiresClientApproval: draft.requiresClientApproval,
          ...(request.kind === "workflow"
            ? { stages: draft.stages.map(({ taskName, flowIndex, assignee, startDay, dueDay }) => ({ taskName, flowIndex, assignee: assignee || null, startDay, dueDay })) }
            : { estimateMinutes: minutes }),
        },
      })
      .then(onClose)
      .catch((err) => {
        if (err?.code !== "SIMILAR_WORK") return;
        setRefused(err.matches);
        setSeparate(false);
        toast.error(err.message);
      });
  };
  const general = (data?.warnings || []).filter((w) => w.stage === null);

  return (
    <Drawer
      isOpen={Boolean(id)}
      onClose={onClose}
      title={request?.title || "Task request"}
      subtitle={request ? `${request.requesterName} · ${kindLabel(request.kind)}` : ""}
      footer={
        decides && draft ? (
          <>
            <button className={btnDanger} disabled={busy} onClick={() => setRejecting(true)}>Reject</button>
            <button className={btnPrimary} disabled={busy} onClick={submit}>{approve.isPending ? "Approving…" : "Approve"}</button>
          </>
        ) : null
      }
    >
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : request && draft ? (
        <div className="space-y-5">
          <dl className="space-y-2">
            <Row label="Status"><StatusBadge status={request.status} map={REQUEST_STATUS} /></Row>
            <Row label="Client">{request.project?.name || (request.department && `${request.department.name} department (internal)`)}</Row>
            <Row label="Part of">{request.targetTask?.title}</Row>
            <Row label="Campaign">{request.event}</Row>
            <Row label="Deliverable">{[request.deliverable, request.occurrence].filter(Boolean).join(", ")}</Row>
            <Row label="Description">{request.description}</Row>
            <Row label="Proof">{request.requiresWorkLink ? "A link to the finished work is needed" : ""}</Row>
            <Row label="Why separate">{request.newReason}</Row>
            {!decides && (
              <>
                <Row label="Category">{request.taskCategory?.name}</Row>
                <Row label="Dates">{`${dayText(request.startDay)} to ${dayText(request.dueDay)}`}</Row>
                <Row label="Time">{request.estimateMinutes ? minutesText(request.estimateMinutes) : ""}</Row>
                <Row label="Stages">
                  {request.stages.map((s, i) => `${i + 1}. ${s.taskName}: ${personName(s.assignee) || "nobody yet"}, due ${dayText(s.dueDay)}`).join("\n")}
                </Row>
              </>
            )}
            <Row label="Answer">{request.reviewNote}</Row>
          </dl>
          {["approved", "linked"].includes(request.status) &&
            (request.taskGone ? (
              <p className="text-xs text-slate-500">The task has been deleted since.</p>
            ) : (
              <Link className="inline-block text-sm font-semibold text-[#3F8CFF]" to={taskPath(request.task._id, idOf(request.task.project))}>Open the task</Link>
            ))}

          {decides && (
            <>
              {general.length > 0 && (
                <ul className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800 space-y-1" data-testid="warnings">
                  {general.map((w) => <li key={w.code + w.text}>{w.text}</li>)}
                </ul>
              )}
              <SimilarWork
                matches={matches}
                action={{ label: "Link to this task", always: true, busy, onClick: (m) => link.mutateAsync({ id, data: { taskId: m._id, note, revision: request.revision } }).then(onClose).catch(() => {}) }}
              />
              {strong.length > 0 && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} />
                  This is separate work, so make a new task
                </label>
              )}
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <Field label="Task name" required><input className={inputCls} maxLength={300} value={draft.title} onChange={(e) => set({ title: e.target.value })} /></Field>
                <Field label="Category" required hint="Decides the points, and the client's monthly package">
                  <select className={inputCls} value={draft.taskCategory} onChange={(e) => set({ taskCategory: e.target.value })}>
                    {!options && <option value={draft.taskCategory}>{request.taskCategory?.name}</option>}
                    {options?.categories.filter((c) => !c.coversWork || c._id === draft.taskCategory).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Start" required><input type="date" max={draft.dueDay} className={inputCls} value={draft.startDay} onChange={(e) => set({ startDay: e.target.value })} /></Field>
                  <Field label="Due" required><input type="date" min={options?.today} className={inputCls} value={draft.dueDay} onChange={(e) => set({ dueDay: e.target.value })} /></Field>
                  {request.kind !== "workflow" && (
                    <Field label="Hours" required><input type="number" min="0" step="any" className={inputCls} value={draft.hours} onChange={(e) => set({ hours: e.target.value })} /></Field>
                  )}
                  <Field label="Priority">
                    <select className={inputCls} value={draft.priority} onChange={(e) => set({ priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
                  </Field>
                </div>
                {request.kind === "workflow" && (
                  <Field label="Stages" group hint={`From the flow "${request.taskFlow?.name || ""}". Each stage opens when the one before it is finished.`}>
                    <StagesEditor stages={draft.stages} onChange={(stages) => set({ stages })} people={people} warnings={data.warnings} min={draft.startDay} max={draft.dueDay} />
                  </Field>
                )}
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={draft.requiresClientApproval} onChange={(e) => set({ requiresClientApproval: e.target.checked })} />
                  The client has to approve it
                </label>
                <Field label={`Note to ${request.requesterName}`}><textarea className={inputCls} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              </div>
            </>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1">History</p>
            <ul className="space-y-1 text-xs text-slate-500">
              {request.history.map((h, i) => (
                <li key={i}>{`${ACTIONS[h.action] || h.action} by ${personName(h.by) || "someone"}, ${new Date(h.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <ConfirmModal
        isOpen={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject this request?"
        message={`${request?.requesterName || "The person"} will see your reason.`}
        reasonLabel="Reason"
        reasonRequired
        confirmLabel="Reject"
        danger
        busy={reject.isPending}
        onConfirm={(reason) => reject.mutateAsync({ id, data: { reason, revision: request.revision } }).then(() => { setRejecting(false); onClose(); }).catch(() => {})}
      />
    </Drawer>
  );
};

export default RequestDrawer;
