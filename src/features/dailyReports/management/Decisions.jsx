import React, { useState } from "react";
import { FiCheckCircle, FiDownload, FiExternalLink, FiPlus } from "react-icons/fi";
import { downloadCsv } from "../../accounts/utils/format";
import { Drawer, EmptyState, ErrorState, Field, SegmentedTabs, Spinner, btnDanger, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { dayText, stamp, taskPath } from "../utils";
import ActionForm, { PersonSelect } from "./ActionForm";
import { useActions, useChangeAction, useFinishAction, useOptions } from "./api";
import { KIND } from "./utils";

const LOG = { added: "Added", changed: "Changed", done: "Finished", cancelled: "No longer needed" };

/** One decision: finish it, change who and when, or cancel it. */
const ActionDrawer = ({ action, today, onClose }) => {
  const [mode, setMode] = useState("done");
  const [form, setForm] = useState({ outcome: "", evidence: "", note: "", owner: String(action.owner), dueDay: action.dueDay, rootCause: action.capa?.rootCause || "", corrective: action.capa?.corrective || "", preventive: action.capa?.preventive || "" });
  const { data: options } = useOptions(action.mayEdit);
  const finish = useFinishAction();
  const change = useChangeAction();
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));
  const busy = finish.isPending || change.isPending;
  const base = { id: action._id, revision: action.revision };
  const isCapa = action.kind === "capa";
  const save = () =>
    (mode === "change"
      ? change.mutateAsync({ ...base, owner: form.owner, dueDay: form.dueDay, note: form.note })
      : finish.mutateAsync({ ...base, outcome: form.outcome, evidence: form.evidence, cancel: mode === "cancel", capa: isCapa ? { rootCause: form.rootCause, corrective: form.corrective, preventive: form.preventive } : undefined })
    ).then(onClose).catch(() => {});
  const ready = mode === "change" ? form.note.trim() && form.owner && form.dueDay >= today : form.outcome.trim() && (mode === "cancel" || !isCapa || (form.rootCause.trim() && form.corrective.trim() && form.preventive.trim()));
  const facts = [["From", action.source?.label], ["Decided by", `${action.decidedByName}, ${dayText(action.decidedDay)}`], ["Responsible", action.ownerName], ["By", dayText(action.dueDay)], ["Problem", action.capa?.problem], ["Cause", action.status !== "open" && action.capa?.rootCause], ["Corrected", action.status !== "open" && action.capa?.corrective], ["Prevention", action.status !== "open" && action.capa?.preventive], ["Result", action.outcome]].filter(([, v]) => v);
  return (
    <Drawer isOpen onClose={onClose} title={KIND[action.kind]} footer={action.mayClose ? <><button className={btnGhost} onClick={onClose}>Close</button><button className={mode === "cancel" ? btnDanger : btnPrimary} disabled={busy || !ready} onClick={save}>{{ done: "Mark as finished", change: "Save change", cancel: "No longer needed" }[mode]}</button></> : null}>
      <div className="space-y-5">
        <p className="text-sm font-semibold text-slate-800 whitespace-pre-wrap break-words">{action.title}</p>
        {action.detail && <p className="text-sm text-slate-700 whitespace-pre-wrap break-words">{action.detail}</p>}
        <dl className="text-sm text-slate-700 space-y-1">
          {facts.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{k}: </dt><dd className="inline break-words">{v}</dd></div>)}
          {action.evidence && <div><a className="text-[#3F8CFF] break-all" href={action.evidence} target="_blank" rel="noopener noreferrer">{action.evidence}</a></div>}
          {action.linkedTask && <div><a className="text-[#3F8CFF]" href={taskPath(action.linkedTask)} target="_blank" rel="noopener noreferrer">Open the linked task</a></div>}
        </dl>
        {action.mayClose && (
          <section className="rounded-xl border border-slate-200 p-4 space-y-3">
            {action.mayEdit && <SegmentedTabs tabs={[{ value: "done", label: "Finish" }, { value: "change", label: "Change date or person" }, { value: "cancel", label: "Not needed" }]} value={mode} onChange={setMode} />}
            {mode === "change" ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Responsible" required><PersonSelect label="Responsible" people={options?.people} value={form.owner} onChange={set("owner")} /></Field>
                  <Field label="By" required><input type="date" className={inputCls} min={today} value={form.dueDay} onChange={set("dueDay")} /></Field>
                </div>
                <Field label="Why does it change?" required><textarea className={inputCls} rows={2} maxLength={2000} value={form.note} onChange={set("note")} /></Field>
              </>
            ) : (
              <>
                {isCapa && mode === "done" && [["rootCause", "What caused it"], ["corrective", "What was corrected"], ["preventive", "How it is prevented from now on"]].map(([k, l]) => <Field key={k} label={l} required><textarea className={inputCls} rows={2} maxLength={2000} value={form[k]} onChange={set(k)} /></Field>)}
                <Field label={mode === "cancel" ? "Why is it not needed?" : "Result"} required><textarea className={inputCls} rows={2} maxLength={3000} value={form.outcome} onChange={set("outcome")} /></Field>
                {mode === "done" && <Field label="Link as proof"><input className={inputCls} placeholder="https://" maxLength={1000} value={form.evidence} onChange={set("evidence")} /></Field>}
              </>
            )}
          </section>
        )}
        <ul className="space-y-1 text-xs text-slate-500">{action.log.map((l, i) => <li key={i}>{`${LOG[l.action] || l.action} by ${l.name}, ${stamp(l.at)}${l.note ? `: ${l.note}` : ""}`}</li>)}</ul>
      </div>
    </Drawer>
  );
};

/** All decisions and actions in one list, wherever they were made. `mine`: only what I have to do. */
const Decisions = ({ mine = false }) => {
  const [state, setState] = useState("open");
  const [opened, setOpened] = useState(null);
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isError, error, refetch } = useActions({ state, ...(mine ? { mine: 1 } : {}) });
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  // Daily report actions have their own list right above on "For me to do"
  const rows = data.rows.filter((r) => !(mine && r.place === "daily_report"));
  if (mine && state === "open" && !rows.length) return null;
  const table = [["What", "Kind", "From", "Decided by", "Decided on", "Responsible", "By", "State", "Result"], ...rows.map((r) => [r.title, KIND[r.kind], r.source?.label, r.decidedByName, r.decidedDay, r.ownerName, r.dueDay, r.status, r.outcome])];
  return (
    <div className="space-y-3">
      {!mine && (
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs tabs={[{ value: "open", label: "Open", count: state === "open" ? rows.length : undefined }, { value: "done", label: "Finished" }]} value={state} onChange={setState} />
          <span className="ml-auto flex gap-2">
            <button className={btnSmall} onClick={() => downloadCsv(`Decisions ${data.today}.csv`, table)}><FiDownload /> CSV</button>
            {data.mayAdd && <button className={btnPrimary} onClick={() => setAdding(true)}><FiPlus /> Record a decision</button>}
          </span>
        </div>
      )}
      {rows.length === 0 && <EmptyState icon={FiCheckCircle} title={state === "open" ? "Nothing open" : "Nothing finished yet"} />}
      <ul className="space-y-2">
        {rows.map((r) => {
          const overdue = r.status === "open" && r.dueDay && r.dueDay < data.today;
          const body = (
            <>
              <span className="block text-sm font-bold text-slate-800 break-words">{r.title} {r.elsewhere && <FiExternalLink className="inline text-slate-400" />}</span>
              <span className="block text-xs text-slate-500 mt-0.5 break-words">{[r.kind === "capa" ? "CAPA" : "", r.source?.label && `${{ meeting: "Meeting: ", daily_report: "Daily report: " }[r.place] || ""}${r.source.label}`, r.ownerName || "Nobody chosen"].filter(Boolean).join(" · ")}</span>
              <span className={`block text-xs font-semibold mt-1 ${overdue ? "text-red-600" : "text-slate-600"}`}>{r.status === "open" ? (r.dueDay ? `By ${dayText(r.dueDay)}${overdue ? " (overdue)" : ""}` : "No date") : r.outcome}</span>
            </>
          );
          const cls = "block w-full border border-slate-100 rounded-2xl p-4 text-left hover:border-[#3F8CFF]/40";
          return <li key={r._id}>{r.elsewhere ? <a className={cls} href={r.link}>{body}</a> : <button type="button" className={cls} onClick={() => setOpened(r)}>{body}</button>}</li>;
        })}
      </ul>
      {opened && <ActionDrawer key={opened._id} action={opened} today={data.today} onClose={() => setOpened(null)} />}
      <ActionForm isOpen={adding} onClose={() => setAdding(false)} />
    </div>
  );
};

export default Decisions;
