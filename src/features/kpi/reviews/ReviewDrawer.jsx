import React, { useState } from "react";
import { FiPlus } from "react-icons/fi";
import { ConfirmModal, Drawer, EmptyState, ErrorState, Field, Spinner, StatusBadge, btnDanger, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { useReview, useReviewAction, useSaveEntries } from "../api";
import { Box, Combined, Note } from "../components";
import Scorecard, { lineKey } from "../Scorecard";
import AdjustmentForm from "../adjustments/AdjustmentForm";
import AdjustmentList from "../adjustments/AdjustmentList";
import { REVIEW_STATUS, dateText, monthText } from "../utils";

const ASK = {
  return: { title: "Send the review back?", confirmLabel: "Send back", reasonLabel: "What has to change", reasonRequired: true, danger: true },
  reopen: { title: "Reopen this locked month?", message: "The locked result is kept in the history. The month is scored again with the rules in force then.", confirmLabel: "Reopen", reasonLabel: "Reason", reasonRequired: true, danger: true },
  submit: { title: "Send this review?", message: "Its figures can't be changed after this unless it is sent back.", confirmLabel: "Send review" },
  calibrate: { title: "Confirm the calibration?", message: "The review goes to approval.", confirmLabel: "Calibrated" },
  accept: { title: "Accept the appeal?", message: "The month is reopened so it can be corrected and approved again.", confirmLabel: "Accept", reasonLabel: "Answer", reasonRequired: true },
  reject: { title: "Reject the appeal?", confirmLabel: "Reject", reasonLabel: "Answer", reasonRequired: true, danger: true },
};

export const Appeals = ({ appeals = [], children }) => appeals.map((a, i) => (
  <div key={i} className="border border-slate-100 rounded-2xl p-4 text-sm">
    <p className="text-xs font-semibold text-slate-600">Appeal, {dateText(a.at)}{a.about && ` · ${a.about}`}</p>
    <p className="text-slate-800 mt-1 break-words">{a.text}</p>
    {a.link && <a className="text-xs text-[#3F8CFF] break-all" href={/^https?:\/\//.test(a.link) ? a.link : undefined} target="_blank" rel="noreferrer">{a.link}</a>}
    {a.status !== "open" ? <p className="text-xs text-slate-600 mt-2"><b>{a.status === "accepted" ? "Accepted" : "Rejected"}</b> by {a.name}: {a.answer}</p> : children || <p className="text-xs text-amber-700 mt-2">Waiting for an answer</p>}
  </div>
));

const Points = ({ points }) => (
  <div className="grid grid-cols-3 gap-3">
    <Box label="Points earned" value={points.earned} />
    <Box label="Points lost" value={points.lost} tone={points.lost < 0 ? "text-red-600" : undefined} />
    <Box label="Net points" value={points.net} sub={points.byHand ? `${points.byHand > 0 ? "+" : ""}${points.byHand} by adjustment` : undefined} />
  </div>
);
export { Points };

const ReviewDrawer = ({ employee, month, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useReview(employee, month);
  const [edits, setEdits] = useState({});
  const [note, setNote] = useState(null);
  const [ask, setAsk] = useState(null);
  const [adjust, setAdjust] = useState(null);
  const save = useSaveEntries();
  const action = useReviewAction();
  const { person, card, review, can = {} } = data || {};
  const status = review?.status || "open";
  const revision = review?.revision || 0;
  const rows = (card?.roles || []).flatMap((role) => role.lines.map((line) => ({ role, line, key: lineKey(role, line) })));
  const dirty = Object.keys(edits).length > 0 || note !== null;
  const suggested = rows.filter(({ line, key }) => line.suggestNa && line.canEnter && !edits[key]);

  const entry = ({ role, line }, value) => ({ template: role.template, division: role.division || "", metric: line.family, ...value });
  const send = (entries, extra) => save.mutate({ employee, data: { month, revision, entries, ...extra } }, { onSuccess: () => { setEdits({}); setNote(null); } });
  const saveAll = () => send(rows.filter((r) => edits[r.key]).map((r) => entry(r, edits[r.key])), note !== null ? { note } : {});
  const run = (name, body) => action.mutate({ employee, action: name, data: { month, revision, ...body } }, { onSuccess: () => setAsk(null) });
  const close = () => { if (!dirty || window.confirm("Close without saving the figures you entered?")) onClose(); };
  const confirm = (reason) => (["accept", "reject"].includes(ask) ? run("answer", { note: reason, accept: ask === "accept" }) : run(ask, { reason }));

  return (
    <Drawer isOpen onClose={close} width="max-w-4xl" title={person?.name || "KPI review"} subtitle={[monthText(month), person?.position].filter(Boolean).join(" · ")}
      footer={data && card && (
        <div className="flex flex-wrap justify-end gap-2">
          {can.return && <button className={btnDanger} onClick={() => setAsk("return")}>Send back</button>}
          {can.reopen && <button className={btnDanger} onClick={() => setAsk("reopen")}>Reopen month</button>}
          {can.enter && <button className={btnGhost} disabled={!dirty || save.isPending} onClick={saveAll}>{save.isPending ? "Saving…" : "Save draft"}</button>}
          {can.submit && <button className={btnPrimary} disabled={dirty || card.score === null || action.isPending} title={dirty ? "Save first" : undefined} onClick={() => setAsk("submit")}>Send review</button>}
          {can.calibrate && <button className={btnPrimary} disabled={dirty || card.score === null || action.isPending} onClick={() => setAsk("calibrate")}>Calibrated</button>}
          {can.approve && <button className={btnPrimary} disabled={card.score === null || action.isPending} onClick={() => run("approve", { score: card.score })}>Approve and lock {card.score}</button>}
        </div>
      )}>
      {isLoading ? <Spinner label="Reading the month" /> : isError ? <ErrorState error={error} onRetry={refetch} /> : !card ? <EmptyState title="No KPI template in this month" text="Give this person a template under KPI Setup, Employee Allocation." /> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} map={REVIEW_STATUS} />
            {data.mode === "pilot" && <span className="text-xs text-slate-500">Pilot: for checking only</span>}
            {can.adjust && <button className={`${btnGhost} ml-auto`} onClick={() => setAdjust({})}><FiPlus /> Manual adjustment</button>}
          </div>
          <div className="grid md:grid-cols-2 gap-5 items-start">
            <Combined card={card} title={`KPI for ${monthText(month)}`} />
            <Points points={card.points} />
          </div>
          {!card.over && <Note>This month is still running. Figures can be saved now; the review is sent after the month ends.</Note>}
          {can.enter && suggested.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 rounded-2xl px-4 py-3">
              <p className="text-xs text-amber-900 flex-1 min-w-[200px]">{suggested.length} KPI{suggested.length === 1 ? " has" : "s have"} no records: {suggested.map((s) => s.line.name).join(", ")}. If there was no such work, set {suggested.length === 1 ? "it" : "them"} as not applicable. If the work is missing from the CRM, enter the figure.</p>
              <button className={btnGhost} disabled={save.isPending || dirty} onClick={() => send(suggested.map((s) => entry(s, { na: true, reason: "No such work this month" })))}>Set as not applicable</button>
            </div>
          )}
          <Scorecard card={card} edits={edits} onEdit={can.enter ? (key, value) => setEdits((e) => ({ ...e, [key]: value })) : undefined}
            onClear={(key) => send([entry(rows.find((r) => r.key === key), { clear: true })])}
            onException={can.adjust ? (role, line, event) => setAdjust({ type: "exception", template: role.template, metric: line.family, eventId: event.id, eventTitle: event.title, day: dateText(event.date) && new Date(event.date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) }) : undefined} />
          <Appeals appeals={review?.appeals}>{can.answer && <div className="flex gap-2 mt-3"><button className={btnGhost} onClick={() => setAsk("reject")}>Reject</button><button className={btnPrimary} onClick={() => setAsk("accept")}>Accept</button></div>}</Appeals>
          {data.adjustments.length > 0 && <div><h4 className="text-sm font-bold text-slate-800 mb-2">Manual adjustments</h4><AdjustmentList rows={data.adjustments} categories={card.categories} /></div>}
          {(can.enter || review?.note) && <Field label="Review note"><textarea rows={2} className={inputCls} disabled={!can.enter} value={note ?? review?.note ?? ""} onChange={(e) => setNote(e.target.value)} /></Field>}
          {review?.acknowledgedAt && <p className="text-xs text-slate-600">Confirmed by the employee on {dateText(review.acknowledgedAt)}{review.employeeComment && `: ${review.employeeComment}`}</p>}
          {review?.log?.length > 0 && (
            <details className="text-xs text-slate-600"><summary className="cursor-pointer font-semibold">History</summary>
              <ul className="mt-2 space-y-1.5">{review.revisions?.map((r, i) => <li key={`r${i}`}>Earlier locked result: <b>{r.finalScore}</b>, reopened {dateText(r.reopenedAt)}: {r.reason}</li>)}{[...review.log].reverse().map((l, i) => <li key={i}>{dateText(l.at)} · {l.name} · {l.action}{l.note && ` · ${l.note}`}</li>)}</ul>
            </details>
          )}
        </div>
      )}
      <ConfirmModal isOpen={Boolean(ask)} onClose={() => setAsk(null)} busy={action.isPending} {...ASK[ask]} onConfirm={confirm} />
      {adjust && <AdjustmentForm person={{ _id: employee, name: person.name }} month={month} card={card} preset={adjust} onClose={() => setAdjust(null)} />}
    </Drawer>
  );
};

export default ReviewDrawer;
