import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FiChevronDown } from "react-icons/fi";
import { Field, StatusBadge, btnSmall, inputCls } from "../accounts/components/ui";
import { LINE_STATUS, REVIEWERS, UNITS, dateText, figure, targetText } from "./utils";

/** The records behind a figure. */
const Events = ({ line, onException }) => (
  <ul className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-72 overflow-y-auto">
    {line.events.map((e) => (
      <li key={e.id} className="px-3 py-2 flex items-start justify-between gap-3 text-xs">
        <span className="min-w-0">
          <span className={`block font-semibold break-words ${e.excluded ? "text-slate-500 line-through" : "text-slate-700"}`}>
            {e.task && e.project ? <Link className="hover:text-[#3F8CFF]" to={`/projects/${e.project}/${e.task}`} onClick={(event) => event.stopPropagation()}>{e.title}</Link> : e.title}
          </span>
          <span className="block text-slate-500">{[dateText(e.date), e.about, e.note, e.excluded && `Left out: ${e.exception}`].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className={`font-semibold tabular-nums ${e.waiting ? "text-amber-700" : e.ok === false || e.ok === 0 ? "text-red-600" : "text-slate-600"}`}>
            {e.waiting ? "Waiting for review" : typeof e.ok === "number" && e.ok > 0 && e.ok < 1 ? `${Math.round(e.ok * 100)}%` : e.ok !== undefined ? (e.ok ? "Yes" : "No") : e.of !== undefined ? `${e.amount} / ${e.of}` : e.amount ?? 1}
          </span>
          {onException && !e.excluded && <button type="button" className={btnSmall} onClick={() => onException(line, e)}>Not their fault</button>}
        </span>
      </li>
    ))}
    {line.eventCount > line.events.length && <li className="px-3 py-2 text-xs text-slate-500">and {line.eventCount - line.events.length} older</li>}
  </ul>
);

/** A reviewer's figure for one KPI. Kept by the parent until it is saved. */
const Entry = ({ line, value, onChange }) => {
  const set = (patch) => onChange({ ...value, ...patch });
  const top = Math.max(5, ...(line.rubric || []).map((r) => r.score));
  return (
    <div className="space-y-3 bg-slate-50 rounded-xl p-3">
      <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
        <input type="checkbox" checked={Boolean(value.na)} onChange={(e) => set({ na: e.target.checked })} /> Does not apply this month (its marks go to the other KPIs)
      </label>
      {!value.na && line.measure === "rating" && (
        <div role="radiogroup" aria-label={`Rating of ${line.name}`} className="space-y-1">
          {Array.from({ length: top }, (_, i) => i + 1).map((n) => (
            <label key={n} className="flex items-start gap-2 text-xs text-slate-700">
              <input type="radio" name={line.key} checked={Number(value.value) === n} onChange={() => set({ value: n })} />
              <span><b>{n}</b> {line.rubric?.find((r) => r.score === n)?.label}</span>
            </label>
          ))}
        </div>
      )}
      {!value.na && line.measure === "passfail" && (
        <Field label="Result"><select className={inputCls} value={value.value ?? ""} onChange={(e) => set({ value: e.target.value })}><option value="">Choose</option><option value="1">Pass</option><option value="0">Fail</option></select></Field>
      )}
      {!value.na && !["rating", "passfail"].includes(line.measure) && (
        <Field label={`Actual${line.measure === "percent" ? " (%)" : line.unit ? ` (${line.unit})` : ""}`}><input type="number" min="0" step="any" className={inputCls} value={value.value ?? ""} onChange={(e) => set({ value: e.target.value })} /></Field>
      )}
      {!value.na && <Field label="Evidence" required={line.manual} hint={line.evidenceRule || "A link, or a documented example"}><input className={inputCls} value={value.evidence || ""} onChange={(e) => set({ evidence: e.target.value })} /></Field>}
      <Field label="Reason" required={value.na || !line.manual}><input className={inputCls} value={value.reason || ""} onChange={(e) => set({ reason: e.target.value })} /></Field>
    </div>
  );
};

const Line = ({ line, category, open, onToggle, edit, onEdit, onClear, onException }) => (
  <li className="border-b border-slate-100 last:border-0">
    <button type="button" onClick={onToggle} aria-expanded={open} className="w-full text-left px-4 py-3 grid grid-cols-[1fr_auto] md:grid-cols-[minmax(0,1fr)_110px_110px_90px_120px_16px] gap-x-3 gap-y-1 items-center hover:bg-slate-50/70">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-800">{line.name}</span>
        <span className="block text-xs text-slate-500">{[category, line.sourceLabel].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="text-xs text-slate-500 md:text-right">Target <b className="text-slate-700 md:block">{targetText(line)}</b></span>
      <span className="text-xs text-slate-500 md:text-right">Actual <b className="text-slate-700 md:block">{figure(line.value, line)}</b></span>
      <span className="text-sm font-bold text-slate-800 md:text-right tabular-nums">{line.status === "scored" ? line.earned : "–"}<span className="text-xs font-normal text-slate-500"> / {line.status === "na" ? 0 : line.marks}</span></span>
      <span className="md:text-right">{edit ? <StatusBadge status="edit" map={{ edit: { label: "Not saved", cls: "bg-[#ECF3FF] text-[#2f6fd6]" } }} /> : <StatusBadge status={line.status} map={LINE_STATUS} />}</span>
      <FiChevronDown className={`hidden md:block w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    {open && (
      <div className="px-4 pb-4 space-y-3">
        {line.note && <p className="text-xs text-slate-600">{line.note}</p>}
        <p className="text-xs text-slate-500">
          {[line.purpose, line.sop && `SOP ${line.sop}`, line.monthTarget !== line.target && line.monthTarget !== null && `Whole month: ${figure(line.monthTarget, line)}`, line.overridden && "Target set for this employee", line.manual && `Entered by: ${REVIEWERS[line.reviewer]}`, line.exceptions].filter(Boolean).join(" · ")}
        </p>
        {line.status === "scored" && line.measure !== "passfail" && line.direction === "higher" && line.target > 0 && (
          <p className="text-xs text-slate-700 bg-[#F0F6FF] rounded-lg px-3 py-2 tabular-nums">{figure(line.value, line)} ÷ {figure(line.target, line)} × {line.marks} marks = <b>{line.earned}</b></p>
        )}
        {line.entry && (
          <p className="text-xs text-slate-600">
            {line.entry.name}, {dateText(line.entry.at)}: {line.entry.na ? "does not apply" : figure(line.entry.value, line)}
            {line.entry.evidence && <> · Evidence: {/^https?:\/\//.test(line.entry.evidence) ? <a className="text-[#3F8CFF] break-all" href={line.entry.evidence} target="_blank" rel="noreferrer">{line.entry.evidence}</a> : line.entry.evidence}</>}
            {line.autoValue !== undefined && line.autoValue !== null && <> · The CRM's own figure: {figure(line.autoValue, line)}</>}
          </p>
        )}
        {line.events.length > 0 && <Events line={line} onException={onException} />}
        {onEdit && line.canEnter && (edit ? <Entry line={line} value={edit} onChange={onEdit} /> : (
          <div className="flex gap-2">
            <button type="button" className={btnSmall} onClick={() => onEdit(line.entry ? { ...line.entry } : { na: false })}>{line.entry ? "Change" : line.manual ? "Enter figure" : "Change figure or set not applicable"}</button>
            {line.entry && <button type="button" className={btnSmall} onClick={onClear}>Clear</button>}
          </div>
        ))}
      </div>
    )}
  </li>
);

export const lineKey = (role, line) => `${role.template}|${role.division || ""}|${line.family}`;

/** All roles of one month. `edits` with `onEdit` lets a reviewer enter figures. */
const Scorecard = ({ card, edits = {}, onEdit, onClear, onException }) => {
  const [open, setOpen] = useState({});
  const names = Object.fromEntries((card.categories || []).map((c) => [c.key, c.name]));
  return (
    <div className="space-y-4">
      {card.roles.map((role) => (
        <section key={`${role.template}-${role.division}`} className="bg-white border border-slate-100 rounded-2xl overflow-hidden">
          <header className="px-4 py-3 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-800">{role.name}</h4>
              <p className="text-xs text-slate-500">{[role.division && UNITS[role.division], role.sop && `SOP ${role.sop}`, role.version && `version ${role.version}`, `${role.percent}% of the score`].filter(Boolean).join(" · ")}</p>
            </div>
            <p className="text-lg font-bold text-slate-900 tabular-nums">{role.score ?? role.provisional ?? "–"}<span className="text-xs font-normal text-slate-500"> / 100{role.score === null && role.provisional !== null ? " so far" : ""}</span></p>
          </header>
          {role.problem && <p className="px-4 py-3 text-sm text-red-600">{role.problem}</p>}
          <ul>
            {role.lines.map((line) => {
              const key = lineKey(role, line);
              return <Line key={key} line={{ ...line, key }} category={names[line.category]} open={Boolean(open[key])} onToggle={() => setOpen((o) => ({ ...o, [key]: !o[key] }))} edit={edits[key]} onEdit={onEdit && ((value) => onEdit(key, value))} onClear={() => onClear(key)} onException={onException && ((l, e) => onException(role, l, e))} />;
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default Scorecard;
