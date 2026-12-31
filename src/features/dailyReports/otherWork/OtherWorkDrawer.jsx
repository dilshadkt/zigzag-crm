import React, { useEffect, useState } from "react";
import { Drawer, ErrorState, Field, Spinner, StatusBadge, btnDanger, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import SimilarWork from "../../taskRequests/SimilarWork";
import { useRequestOptions } from "../../taskRequests/api";
import { dayText, fullDay, idOf, minutesText, stamp, taskPath } from "../utils";
import OtherWorkForm from "./OtherWorkForm";
import { useConfirmCash, useDecideOther, useOtherOne, useWithdrawOther } from "./api";
import { HISTORY, OTHER_STATUS, categoryText, place } from "./utils";

const spent = (minutes) => minutesText(minutes) || "0m";

const Decide = ({ data, onClose }) => {
  const { work, time, points } = data;
  const { data: options } = useRequestOptions();
  const decide = useDecideOther();
  const [type, setType] = useState("approve");
  const [category, setCategory] = useState(idOf(work.taskCategory));
  const [hours, setHours] = useState(String(Math.round((work.minutes / 60) * 100) / 100));
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const minutes = Math.round(Number(hours) * 60);
  const over = time.free === null ? minutes : Math.max(0, minutes - time.free);
  const approving = type === "approve";
  const ready = approving ? Boolean(category) && minutes >= 1 && (!over || (sure && note.trim())) : Boolean(note.trim());
  const send = () => decide.mutateAsync({ id: work._id, revision: work.revision, type, note, ...(approving ? { taskCategory: category, minutes, confirmTime: sure } : {}) }).then(onClose).catch(() => {});
  return (
    <section className="rounded-xl border border-slate-200 p-4 space-y-3" data-testid="decide-other">
      <Field label="Your decision">
        <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="approve">Approve</option>
          <option value="clarify">Ask a question</option>
          <option value="reject">Do not approve</option>
        </select>
      </Field>
      {approving && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
            <Field label="Category" required hint={points !== null && category === idOf(work.taskCategory) ? `Gives ${points} points on ${dayText(work.day)}` : "Decides the points"}>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Choose</option>
                {options?.categories.filter((c) => !c.coversWork).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Hours" required><input type="number" min="0" max="24" step="any" className={inputCls} value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
          </div>
          <p className="text-xs text-slate-600">
            {time.attended === null
              ? "No attendance on that day."
              : `At work ${spent(time.attended)}, timed tasks ${spent(time.timed)}, other work already approved ${spent(time.approved)}. Free: ${spent(time.free)}.`}
          </p>
          {over > 0 && (
            <label className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <input type="checkbox" className="mt-0.5" checked={sure} onChange={(e) => setSure(e.target.checked)} />
              {time.attended === null ? "Approve although there is no attendance. Write why below." : `This is ${minutesText(over)} more than the free time. Lower the hours, or tick this and write why it is right.`}
            </label>
          )}
        </>
      )}
      <Field label={type === "clarify" ? "Your question" : approving ? "Remark" : "Reason"} required={!approving || over > 0}><textarea className={inputCls} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <button type="button" className={type === "reject" ? btnDanger : btnPrimary} disabled={decide.isPending || !ready} onClick={send}>{decide.isPending ? "Saving…" : { approve: "Approve", clarify: "Send question", reject: "Do not approve" }[type]}</button>
    </section>
  );
};

/** One entry: what was done, the decision, and its history. */
const OtherWorkDrawer = ({ id, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useOtherOne(id);
  const withdraw = useWithdrawOther();
  const confirm = useConfirmCash();
  const [editing, setEditing] = useState(false);
  const [cashNote, setCashNote] = useState("");
  useEffect(() => setEditing(false), [id]);
  const work = data?.work;
  const open = ["pending", "clarify", "approving"].includes(work?.status);
  const facts = work
    ? [
        ["Client", place(work)], ["Category", categoryText(work)], ["Time", `${minutesText(work.approvedMinutes ?? work.minutes)}${work.approvedMinutes && work.approvedMinutes !== work.minutes ? ` (entered ${minutesText(work.minutes)})` : ""}`],
        ["Quantity", work.quantity], [work.mode === "link" ? "Same as" : "Extra part of", work.targetTitle], ["Reason", work.reason],
        ["Money collected", work.cash?.collected ? `${work.cash.reference}${work.cash.confirmedAt ? `, confirmed by ${work.cash.confirmedName}` : ", not confirmed by Accounts yet"}` : ""],
      ].filter(([, v]) => v)
    : [];
  return (
    <>
      <Drawer
        isOpen={Boolean(id) && !editing}
        onClose={onClose}
        title={work?.title || "Other work"}
        subtitle={work ? `${work.employeeName} · ${fullDay(work.day)}` : ""}
        footer={
          data?.isOwn && ["pending", "clarify"].includes(work.status) ? (
            <>
              <button type="button" className={btnGhost} disabled={withdraw.isPending} onClick={() => withdraw.mutateAsync(id).then(onClose).catch(() => {})}>Remove</button>
              <button type="button" className={btnPrimary} onClick={() => setEditing(true)}>{work.status === "clarify" ? "Answer" : "Change"}</button>
            </>
          ) : null
        }
      >
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : work ? (
          <div className="space-y-5">
            <StatusBadge status={work.status} map={OTHER_STATUS} />
            {work.status === "clarify" && <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-800"><b>{work.reviewerName} asks:</b> {work.reviewNote}</p>}
            {work.description && <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">{work.description}</p>}
            <dl className="text-sm text-slate-700 space-y-1">
              {facts.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{k}: </dt><dd className="inline break-words">{v}</dd></div>)}
              {work.link && <div><dt className="inline font-semibold">Proof: </dt><dd className="inline"><a className="text-[#3F8CFF] break-all" href={work.link} target="_blank" rel="noopener noreferrer">{work.link}</a></dd></div>}
              {work.task && <div><a className="text-[#3F8CFF]" href={taskPath(work.task, idOf(work.project))} target="_blank" rel="noopener noreferrer">Open the task</a></div>}
            </dl>
            {data.canReview && open && (
              <>
                <SimilarWork matches={data.matches} compact text="If it is the same work, do not approve it a second time." />
                {data.logs.length > 0 && <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600"><p className="font-bold text-slate-700">Similar entries</p>{data.logs.map((l) => <p key={l._id} className="mt-1">{`${l.employeeName}, ${dayText(l.day)}: ${l.title}, ${minutesText(l.minutes)} (${OTHER_STATUS[l.status]?.label.toLowerCase()})`}</p>)}</div>}
                <Decide key={work.revision} data={data} onClose={onClose} />
              </>
            )}
            {data.canConfirmCash && work.status === "approved" && !work.cash.confirmedAt && (
              <section className="rounded-xl border border-slate-200 p-4 space-y-3">
                <Field label="Accounts: the money is entered in the books" hint="This is only a tick. It makes no payment or entry."><input className={inputCls} maxLength={1000} placeholder="Note, if any" value={cashNote} onChange={(e) => setCashNote(e.target.value)} /></Field>
                <button type="button" className={btnPrimary} disabled={confirm.isPending} onClick={() => confirm.mutateAsync({ id, note: cashNote }).catch(() => {})}>Confirm</button>
              </section>
            )}
            <section>
              <h4 className="text-xs font-semibold text-slate-600 mb-1">History</h4>
              <ul className="space-y-1 text-xs text-slate-500">{work.history.map((h, i) => <li key={i}>{`${HISTORY[h.action] || h.action} by ${h.name}, ${stamp(h.at)}${h.note ? `: ${h.note}` : ""}`}</li>)}</ul>
            </section>
          </div>
        ) : null}
      </Drawer>
      <OtherWorkForm day={editing && work ? work.day : null} work={work} onClose={() => setEditing(false)} />
    </>
  );
};

export default OtherWorkDrawer;
