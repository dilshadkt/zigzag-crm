import React, { useEffect, useState } from "react";
import { FiExternalLink, FiPlus, FiX } from "react-icons/fi";
import { Drawer, ErrorState, Field, Spinner, btnGhost, btnPrimary, btnSmall, inputCls } from "../accounts/components/ui";
import SimilarTasksHint from "../taskRequests/SimilarTasksHint";
import { useRequestOptions } from "../taskRequests/api";
import { useMyDay, useSendReport } from "./api";
import { KIND_TEXT, REPEAT_DAYS, clock, count, dayText, dueText, fullDay, minutesText, taskPath } from "./utils";

const hoursOf = (minutes) => (minutes === null || minutes === undefined ? "" : String(Math.round((minutes / 60) * 100) / 100));
const toMinutes = (hours) => (hours === "" ? null : Math.round(Number(hours) * 60));

const TaskLink = ({ item }) =>
  item.task ? (
    <a className="shrink-0 text-slate-400 hover:text-[#3F8CFF]" href={taskPath(item.task, item.project)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title}`}>
      <FiExternalLink />
    </a>
  ) : null;

const TaskLine = ({ item, extra }) => (
  <li className="flex items-start justify-between gap-2 py-1.5 text-sm text-slate-700">
    <span className="min-w-0 break-words">
      {[item.parentTitle, item.title].filter(Boolean).join(": ")}
      <span className="block text-[11px] text-slate-500">{[item.projectName, extra, item.workedMinutes > 0 && `${minutesText(item.workedMinutes)} worked`].filter(Boolean).join(" · ")}</span>
    </span>
    <TaskLink item={item} />
  </li>
);

/** The day's report, already filled in from tasks and attendance. `day`: which day, null when closed. */
const ReportForm = ({ day, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useMyDay(day);
  const { data: options } = useRequestOptions(Boolean(day));
  const send = useSendReport();
  const [items, setItems] = useState({});
  const [extras, setExtras] = useState([]);
  const [note, setNote] = useState("");
  const [changeNote, setChangeNote] = useState("");

  const version = data ? `${data.day}:${data.report?.revision ?? "new"}:${data.snapshot.builtAt}` : "";
  useEffect(() => {
    if (!version) return;
    setItems(Object.fromEntries(data.snapshot.items.filter((i) => i.needsAnswer).map((i) => [i.subTask, { reason: i.reason, cause: i.cause, nextStep: i.nextStep, support: i.support, hours: hoursOf(i.remainingMinutes) }])));
    setExtras((data.report?.extras || []).map((e) => ({ text: e.text, link: e.link || "", project: e.project || "", hours: hoursOf(e.minutes) })));
    setNote(data.report?.note || "");
    setChangeNote("");
    // Only a newly read day replaces what was typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const setItem = (id, patch) => setItems((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  const setExtra = (index, patch) => setExtras((all) => all.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const snapshot = data?.snapshot;
  const open = snapshot?.items.filter((i) => i.needsAnswer && items[i.subTask]) || [];
  const done = snapshot?.items.filter((i) => i.group === "done") || [];
  const other = snapshot?.items.filter((i) => i.group !== "done" && !i.needsAnswer) || [];
  const noReason = open.find((i) => !items[i.subTask].reason.trim());
  const attendance = snapshot?.attendance;

  const submit = () =>
    send
      .mutateAsync({
        day: data.day,
        revision: data.report?.revision,
        changeNote,
        note,
        items: open.map((i) => {
          const { hours, ...row } = items[i.subTask];
          return { subTask: i.subTask, ...row, remainingMinutes: toMinutes(hours) };
        }),
        extras: extras.filter((e) => e.text.trim()).map(({ hours, ...e }) => ({ ...e, minutes: toMinutes(hours) })),
      })
      .then(onClose)
      .catch(() => {});

  return (
    <Drawer
      isOpen={Boolean(day)}
      onClose={onClose}
      title="Daily report"
      subtitle={day ? fullDay(day) : ""}
      width="max-w-2xl"
      footer={
        data ? (
          <>
            {(noReason || data.problem) && <p className="mr-auto text-xs text-amber-700">{data.problem || `Give a reason for "${noReason.title}"`}</p>}
            <button className={btnGhost} onClick={onClose}>{data.report ? "Cancel" : "Later"}</button>
            <button className={btnPrimary} disabled={send.isPending || Boolean(data.problem) || Boolean(noReason) || (Boolean(data.report) && !changeNote.trim())} onClick={submit}>
              {send.isPending ? "Sending…" : data.report ? "Send correction" : "Send report"}
            </button>
          </>
        ) : null
      }
    >
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : snapshot ? (
        <div className="space-y-6">
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <p className="font-semibold">
              {`${snapshot.counts.done} done${snapshot.counts.onReview > 0 ? ` (${snapshot.counts.onReview} waiting for review)` : ""} · ${open.length} unfinished`}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {attendance.sessions
                ? [`In ${clock(attendance.firstIn)}`, attendance.lastOut && `out ${clock(attendance.lastOut)}`, attendance.workedMinutes > 0 && `${minutesText(attendance.workedMinutes)} worked`, attendance.breakMinutes > 0 && `${minutesText(attendance.breakMinutes)} break`].filter(Boolean).join(" · ")
                : "No attendance on this day"}
              {snapshot.leave && snapshot.leave !== "full" ? " · half day leave" : ""}
            </p>
          </div>

          {data.report && (
            <Field label="What are you correcting?" required hint="The report you sent before is kept as well">
              <input className={inputCls} maxLength={1000} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} />
            </Field>
          )}

          {open.length > 0 && (
            <section>
              <h4 className="text-sm font-bold text-slate-800">Not finished</h4>
              <p className="text-xs text-slate-500">Your reasons are filled in already. Your department head answers each one.</p>
              <ul className="mt-3 space-y-3">
                {open.map((i) => {
                  const row = items[i.subTask];
                  return (
                    <li key={i.subTask} className="rounded-xl border border-slate-200 p-4 space-y-3" data-testid="unfinished">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 break-words">{[i.parentTitle, i.title].filter(Boolean).join(": ")}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {[i.projectName, KIND_TEXT[i.group], dueText(i), i.movedTo && `now ${dayText(i.movedTo)}`].filter(Boolean).join(" · ")}
                          </p>
                          {i.waitingOn && <p className="text-[11px] font-semibold text-amber-700 mt-0.5">Waiting for {i.waitingOn}</p>}
                          {i.repeatDays >= REPEAT_DAYS && <p className="text-[11px] font-semibold text-red-600 mt-0.5">Unfinished on {i.repeatDays} days</p>}
                        </div>
                        <TaskLink item={i} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
                        <Field label="Reason" required><textarea className={inputCls} rows={2} maxLength={2000} value={row.reason} onChange={(e) => setItem(i.subTask, { reason: e.target.value })} /></Field>
                        <Field label="Cause" required>
                          <select className={inputCls} value={row.cause} onChange={(e) => setItem(i.subTask, { cause: e.target.value })}>
                            {Object.entries(data.causes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                          </select>
                        </Field>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_110px] gap-3">
                        <Field label="Next step"><input className={inputCls} maxLength={1000} value={row.nextStep} onChange={(e) => setItem(i.subTask, { nextStep: e.target.value })} /></Field>
                        <Field label="Help you need"><input className={inputCls} maxLength={1000} value={row.support} onChange={(e) => setItem(i.subTask, { support: e.target.value })} /></Field>
                        <Field label="Hours left"><input type="number" min="0" step="any" className={inputCls} value={row.hours} onChange={(e) => setItem(i.subTask, { hours: e.target.value })} /></Field>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section>
            <h4 className="text-sm font-bold text-slate-800">Done</h4>
            {done.length ? (
              <ul className="mt-1 divide-y divide-slate-100">{done.map((i) => <TaskLine key={i.subTask} item={i} extra={i.status === "on-review" ? "waiting for review" : "finished"} />)}</ul>
            ) : (
              <p className="text-xs text-slate-500 mt-1">No tasks handed in on this day.</p>
            )}
          </section>

          {other.length > 0 && (
            <section>
              <h4 className="text-sm font-bold text-slate-800">Changed by others</h4>
              <ul className="mt-1 divide-y divide-slate-100">{other.map((i) => <TaskLine key={i.subTask} item={i} extra={i.movedTo ? `moved to ${dayText(i.movedTo)}` : "sent back for re-work"} />)}</ul>
            </section>
          )}

          <section>
            <h4 className="text-sm font-bold text-slate-800">Other work</h4>
            <p className="text-xs text-slate-500">Only work that is not in your tasks: visits, calls, meetings, helping someone.</p>
            <ul className="mt-2 space-y-3">
              {extras.map((row, index) => (
                <li key={index} className="rounded-xl border border-slate-200 p-3 space-y-2" data-testid="extra">
                  <div className="flex items-start gap-2">
                    <input className={inputCls} aria-label="What you did" placeholder="What you did" maxLength={500} value={row.text} onChange={(e) => setExtra(index, { text: e.target.value })} />
                    <button type="button" className={btnSmall} aria-label="Remove" onClick={() => setExtras((all) => all.filter((_, i) => i !== index))}><FiX /></button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_1fr] gap-2">
                    <select className={inputCls} aria-label="Client" value={row.project} onChange={(e) => setExtra(index, { project: e.target.value })}>
                      <option value="">No client</option>
                      {options?.projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>
                    <input type="number" min="0" max="24" step="any" className={inputCls} aria-label="Hours" placeholder="Hours" value={row.hours} onChange={(e) => setExtra(index, { hours: e.target.value })} />
                    <input className={inputCls} aria-label="Link" placeholder="Link, if any" maxLength={1000} value={row.link} onChange={(e) => setExtra(index, { link: e.target.value })} />
                  </div>
                  <SimilarTasksHint title={row.text} project={row.project} month={data.day.slice(0, 7)} />
                </li>
              ))}
            </ul>
            <button type="button" className={`${btnSmall} mt-2`} onClick={() => setExtras((all) => [...all, { text: "", link: "", project: "", hours: "" }])}><FiPlus /> Add other work</button>
          </section>

          <Field label="Note for your department head"><textarea className={inputCls} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <p className="text-[11px] text-slate-400">{count(snapshot.items.length, "task")} read from the CRM. Sending this report does not change your tasks or points.</p>
        </div>
      ) : null}
    </Drawer>
  );
};

export default ReportForm;
