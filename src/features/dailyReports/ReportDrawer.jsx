import React, { useState } from "react";
import { FiExternalLink } from "react-icons/fi";
import { Drawer, ErrorState, Field, Spinner, StatusBadge, btnGhost, btnPrimary, inputCls } from "../accounts/components/ui";
import Activity from "./Activity";
import DecideForm from "./DecideForm";
import { OtherWorkRow } from "./otherWork/OtherWork";
import { useAcknowledge, useAnswer, useCloseAction, useMarkReviewed, useReport } from "./api";
import { KIND_TEXT, LOG_TEXT, REPEAT_DAYS, REPORT_STATUS, ROW_STATE, addDays, clock, count, dayText, dueText, fullDay, idOf, minutesText, stamp, taskPath } from "./utils";

const HISTORY = { other_work: "Other work approved", sent: "Sent", corrected: "Corrected", acknowledged: "Received", reviewed: "Reviewed" };

/** One text box with an optional link: answering a question, or closing an action. */
const ReplyBox = ({ label, button, busy, onSend }) => {
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  return (
    <div className="border-t border-slate-100 pt-3 space-y-2">
      <Field label={label} required><textarea className={inputCls} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <input className={inputCls} aria-label="Link" placeholder="Link, if any" maxLength={1000} value={link} onChange={(e) => setLink(e.target.value)} />
      <button type="button" className={btnPrimary} disabled={busy || !note.trim()} onClick={() => onSend({ note, link })}>{button}</button>
    </div>
  );
};

const LogLine = ({ entry }) => (
  <li className="text-xs text-slate-600">
    <span className="font-semibold text-slate-700">{entry.name}</span>
    {entry.role ? ` (${entry.role})` : ""} {LOG_TEXT[entry.type] || entry.type}
    {entry.ownerName ? `: ${entry.ownerName}` : ""}
    {entry.dueDay ? `, by ${dayText(entry.dueDay)}` : ""} · {stamp(entry.at)}
    <span className="block text-sm text-slate-800 whitespace-pre-wrap break-words">{entry.note}</span>
    {entry.link && <a className="text-[#3F8CFF] break-all" href={entry.link} target="_blank" rel="noopener noreferrer">{entry.link}</a>}
  </li>
);

const Unfinished = ({ row, data }) => {
  const { report, canReview, isOwn, isManagement, today, causes } = data;
  const answer = useAnswer();
  const close = useCloseAction();
  const decides = canReview && (["open", "clarify"].includes(row.state) || (row.state === "escalated" && isManagement));
  const lines = [
    [row.projectName, KIND_TEXT[row.kind], dueText(row), row.movedTo && `moved to ${dayText(row.movedTo)}`].filter(Boolean).join(" · "),
    row.now && (row.now.removed ? "The task was removed since" : `Now: ${row.now.status.replace(/-/g, " ")}${row.now.dueDate ? `, due ${dayText(row.now.dueDate.slice(0, 10))}` : ""}${row.now.people.length ? `, ${row.now.people.map((p) => p.name).join(", ")}` : ""}`),
  ].filter(Boolean);
  const facts = [["Next step", row.nextStep], ["Help needed", row.support], ["Time left", row.remainingMinutes ? minutesText(row.remainingMinutes) : ""], ["Waiting for", row.waitingOn]].filter(([, v]) => v);
  return (
    <li className="rounded-xl border border-slate-200 p-4 space-y-3" data-testid="exception">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800 break-words">
            {row.title}{" "}
            {row.task && <a className="inline-block align-middle text-slate-400 hover:text-[#3F8CFF]" href={taskPath(row.task, idOf(row.project))} target="_blank" rel="noopener noreferrer" aria-label="Open the task"><FiExternalLink /></a>}
          </p>
          {lines.map((line) => <p key={line} className="text-[11px] text-slate-500 mt-0.5">{line}</p>)}
          {row.repeatDays >= REPEAT_DAYS && <p className="text-[11px] font-semibold text-red-600 mt-0.5">Unfinished on {row.repeatDays} days</p>}
        </div>
        <StatusBadge status={row.state} map={ROW_STATE} />
      </div>
      <p className="text-sm text-slate-800 whitespace-pre-wrap break-words"><span className="font-semibold">{causes[row.cause]}:</span> {row.reason}</p>
      {facts.length > 0 && <dl className="text-xs text-slate-600 space-y-0.5">{facts.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{k}: </dt><dd className="inline break-words">{v}</dd></div>)}</dl>}
      {row.previous && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Earlier, on {dayText(row.previous.day)}: {row.previous.name} {LOG_TEXT[row.previous.type]}. {row.previous.note}</p>}
      {row.log.length > 0 && <ul className="space-y-2 border-l-2 border-slate-200 pl-3">{row.log.map((entry, i) => <LogLine key={i} entry={entry} />)}</ul>}
      {row.state === "action" && <p className={`text-xs font-semibold ${row.actionDueDay < today ? "text-red-600" : "text-orange-700"}`}>{row.ownerName} has to do this by {dayText(row.actionDueDay)}{row.linkedTask && <> · <a className="underline" href={taskPath(row.linkedTask)} target="_blank" rel="noopener noreferrer">linked task</a></>}</p>}
      {isOwn && row.state === "clarify" && <ReplyBox label="Your answer" button="Send answer" busy={answer.isPending} onSend={(d) => answer.mutateAsync({ id: report._id, row: row._id, ...d }).catch(() => {})} />}
      {row.mayClose && <ReplyBox label="What was done" button="Mark as done" busy={close.isPending} onSend={(d) => close.mutateAsync({ id: report._id, row: row._id, ...d }).catch(() => {})} />}
      {decides && <DecideForm key={row.state} report={report} row={row} today={today} isManagement={isManagement} />}
    </li>
  );
};

const Version = ({ version, employee }) => {
  const done = version.snapshot.items.filter((i) => i.group === "done");
  // A coordinator changed these, so there is nothing left to decide
  const moved = version.snapshot.items.filter((i) => i.movedTo && i.movedBy && i.movedBy !== employee);
  return (
    <div className="space-y-4">
      {version.note && <div><h4 className="text-sm font-bold text-slate-800">Note</h4><p className="text-sm text-slate-700 whitespace-pre-wrap break-words">{version.note}</p></div>}
      <div>
        <h4 className="text-sm font-bold text-slate-800">Done</h4>
        {done.length === 0 && <p className="text-xs text-slate-500">No tasks handed in.</p>}
        <ul className="divide-y divide-slate-100">
          {done.map((i) => (
            <li key={i.subTask} className="py-1.5 text-sm text-slate-700 break-words">
              <a className="hover:text-[#3F8CFF]" href={i.task ? taskPath(i.task, i.project) : undefined} target="_blank" rel="noopener noreferrer">{[i.parentTitle, i.title].filter(Boolean).join(": ")}</a>
              <span className="block text-[11px] text-slate-500">{[i.projectName, i.status === "on-review" ? "was waiting for review" : "finished", i.workedMinutes > 0 && `${minutesText(i.workedMinutes)} worked`].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      </div>
      {moved.length > 0 && (
        <div>
          <h4 className="text-sm font-bold text-slate-800">Moved by others</h4>
          <ul className="divide-y divide-slate-100">
            {moved.map((i) => (
              <li key={i.subTask} className="py-1.5 text-sm text-slate-700 break-words">
                {[i.parentTitle, i.title].filter(Boolean).join(": ")}
                <span className="block text-[11px] text-slate-500">{[i.projectName, `${dayText(i.dueDay)} to ${dayText(i.movedTo)}`, i.reason].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Activity activity={version.snapshot.activity} />
      {version.extras.length > 0 && (
        <div>
          <h4 className="text-sm font-bold text-slate-800">Other work</h4>
          <ul className="divide-y divide-slate-100">
            {version.extras.map((e, i) => (
              <li key={i} className="py-1.5 text-sm text-slate-700 break-words">
                {e.text}
                <span className="block text-[11px] text-slate-500">
                  {[e.projectName, e.minutes > 0 && minutesText(e.minutes)].filter(Boolean).join(" · ")}{" "}
                  {e.link && <a className="text-[#3F8CFF] break-all" href={e.link} target="_blank" rel="noopener noreferrer">{e.link}</a>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** One report: the employee's day, and each decision about unfinished work. */
const ReportDrawer = ({ id, onClose, onCorrect, onOtherWork }) => {
  const { data, isLoading, isError, error, refetch } = useReport(id);
  const acknowledge = useAcknowledge();
  const review = useMarkReviewed();
  const [note, setNote] = useState("");
  const report = data?.report;
  const versions = report?.versions || [];
  const latest = versions[versions.length - 1];
  const left = report?.exceptions.filter((e) => ["open", "clarify", "applying"].includes(e.state)).length || 0;
  const reviewing = data?.canReview && report.status !== "reviewed";
  const correctable = data?.isOwn && report.day >= addDays(data.today, -7);
  const attendance = latest?.snapshot.attendance;

  return (
    <Drawer
      isOpen={Boolean(id)}
      onClose={onClose}
      title={report ? report.employeeName : "Daily report"}
      subtitle={report ? [fullDay(report.day), report.departmentName, report.position].filter(Boolean).join(" · ") : ""}
      width="max-w-2xl"
      footer={
        reviewing ? (
          <>
            {left > 0 && <p className="mr-auto text-xs text-slate-500">{count(left, "task")} to decide first</p>}
            {!report.acknowledgedAt && <button className={btnGhost} disabled={acknowledge.isPending} onClick={() => acknowledge.mutateAsync({ id, revision: report.revision }).catch(() => {})}>Mark as received</button>}
            <button className={btnPrimary} disabled={left > 0 || review.isPending} onClick={() => review.mutateAsync({ id, revision: report.revision, note }).then(() => { setNote(""); onClose(); }).catch(() => {})}>Finish review</button>
          </>
        ) : correctable ? (
          <button className={btnGhost} onClick={() => onCorrect(report.day)}>Correct this report</button>
        ) : null
      }
    >
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : report ? (
        <div className="space-y-6">
          <div className="space-y-1">
            <StatusBadge status={report.shown} map={REPORT_STATUS} />
            {report.late && <span className="ml-2 text-xs font-semibold text-amber-700">Sent late</span>}
            {latest && (
              <p className="text-sm text-slate-700">
                {[`${latest.snapshot.counts.done} done`, `${count(report.exceptions.length, "task")} unfinished`, attendance.sessions > 0 && `${clock(attendance.firstIn)} to ${clock(attendance.lastOut) || "now"}`, attendance.workedMinutes > 0 && `${minutesText(attendance.workedMinutes)} worked`].filter(Boolean).join(" · ")}
              </p>
            )}
            {report.reviewedAt && report.status === "reviewed" && (
              <p className="text-xs text-slate-500">Reviewed by {report.reviewerName}{report.reviewerRole ? ` (${report.reviewerRole})` : ""}, {stamp(report.reviewedAt)}{report.reviewNote && <span className="block text-sm text-slate-800 whitespace-pre-wrap break-words">{report.reviewNote}</span>}</p>
            )}
          </div>
          {report.exceptions.length > 0 && (
            <section>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Not finished</h4>
              <ul className="space-y-3">{report.exceptions.map((row) => <Unfinished key={row._id} row={row} data={data} />)}</ul>
            </section>
          )}
          {latest && <Version version={latest} employee={idOf(report.employee)} />}
          {data.otherWork?.length > 0 && (
            <section>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Other work of this day</h4>
              <ul className="space-y-2">{data.otherWork.map((w) => <OtherWorkRow key={w._id} work={w} onOpen={onOtherWork} />)}</ul>
            </section>
          )}
          {reviewing && <Field label={`Remark for ${report.employeeName}`}><textarea className={inputCls} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
          {versions.length > 1 && (
            <section className="space-y-2">
              <h4 className="text-sm font-bold text-slate-800">Earlier versions</h4>
              {versions.slice(0, -1).reverse().map((v) => (
                <details key={v.no} className="rounded-xl border border-slate-200 px-4 py-3">
                  <summary className="cursor-pointer text-sm text-slate-700">Sent {stamp(v.at)}</summary>
                  <div className="pt-3"><Version version={v} employee={idOf(report.employee)} /></div>
                </details>
              ))}
            </section>
          )}
          {report.history.length > 0 && (
            <section>
              <h4 className="text-xs font-semibold text-slate-600 mb-1">History</h4>
              <ul className="space-y-1 text-xs text-slate-500">{report.history.map((h, i) => <li key={i}>{`${HISTORY[h.action] || h.action} by ${h.name}, ${stamp(h.at)}${h.note ? `: ${h.note}` : ""}`}</li>)}</ul>
            </section>
          )}
        </div>
      ) : null}
    </Drawer>
  );
};

export default ReportDrawer;
