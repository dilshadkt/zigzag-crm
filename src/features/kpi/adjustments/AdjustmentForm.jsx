import React, { useEffect, useMemo, useState } from "react";
import { ConfirmModal, Drawer, Field, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { errorText, useAdjustmentPreview, useAdjustments, useCreateAdjustment, useReview, useReviews } from "../api";
import { ADJUSTMENT_TYPES, SOURCES, UNITS, figure, thisMonth, todayKey } from "../utils";

const lastDay = (month) => {
  const [y, m] = month.split("-").map(Number);
  return month === thisMonth() ? todayKey() : new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * person and card are known when it opens from a review or one's own score.
 * `own`: a staff member asking for one of their records to be left out.
 */
const AdjustmentForm = ({ person, month: at, card: known, preset = {}, own = false, onClose }) => {
  const [form, setForm] = useState({ employee: person?._id || "", type: "points", day: lastDay(at || thisMonth()), category: "", division: "", points: "", value: "", metric: "", template: "", eventId: "", reasonCode: "", reason: "", evidence: "", source: "other", ...preset });
  const [clientKey] = useState(newKey);
  const [same, setSame] = useState(null);
  const [settled, setSettled] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const month = form.day.slice(0, 7);
  const people = useReviews(at || thisMonth());
  const { data: options } = useAdjustments({ month: at || thisMonth() });
  const loaded = useReview(own || (known && at === month) ? null : form.employee, month);
  const card = known && at === month ? known : loaded.data?.card;
  const create = useCreateAdjustment();

  const lines = (card?.roles || []).flatMap((r) => r.lines.filter((l) => l.source || l.manual).map((l) => ({ ...l, template: r.template, role: r.name })));
  const line = lines.find((l) => l.family === form.metric && (!form.template || l.template === form.template));
  const what = form.type === "points" ? Number(form.points) !== 0 && form.category : form.type === "metric" ? form.metric && form.value !== "" : form.metric && form.eventId;
  const complete = Boolean(form.employee && what && form.reasonCode && form.reason.trim().length > 4 && form.evidence.trim());
  const body = useMemo(() => JSON.stringify(complete ? form : null), [form, complete]);
  // The preview scores the month twice, so it waits until typing stops
  useEffect(() => {
    const timer = setTimeout(() => setSettled(JSON.parse(body)), 700);
    return () => clearTimeout(timer);
  }, [body]);
  const preview = useAdjustmentPreview(settled);
  const { before, after } = preview.data || {};
  const score = (x) => x?.score ?? x?.provisional ?? "–";
  const send = (confirmSame) => create.mutate({ ...form, clientKey, confirmSame }, { onSuccess: onClose, onError: (e) => e?.same && setSame(errorText(e)) });
  const staff = [...(people.data?.people || []), ...(people.data?.withoutTemplates || [])];

  return (
    <Drawer isOpen onClose={onClose} title={own ? "This was not my fault" : "Manual adjustment"} subtitle="Someone else approves it before it counts"
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!complete || create.isPending} onClick={() => send(false)}>{create.isPending ? "Sending…" : "Send for approval"}</button></>}>
      <div className="space-y-4">
        {person ? <p className="text-sm font-bold text-slate-800">{person.name}</p> : (
          <Field label="Employee" required><select className={inputCls} value={form.employee} onChange={(e) => set({ employee: e.target.value, metric: "", eventId: "" })}><option value="">Choose</option>{staff.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Day it is about" required hint="Its month must not be locked"><input type="date" className={inputCls} max={todayKey()} value={form.day} disabled={own} onChange={(e) => e.target.value && set({ day: e.target.value })} /></Field>
          {!own && !preset.eventId && <Field label="What to adjust" required><select className={inputCls} value={form.type} onChange={(e) => set({ type: e.target.value, metric: "", eventId: "" })}>{Object.entries(ADJUSTMENT_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>}
        </div>
        {form.type === "points" && (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Points (+ or −)" required><input type="number" step="any" className={inputCls} value={form.points} onChange={(e) => set({ points: e.target.value })} /></Field>
              <Field label="Business unit"><select className={inputCls} value={form.division} onChange={(e) => set({ division: e.target.value })}>{Object.entries(UNITS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            </div>
            <Field label="KPI category" required hint="The points go into the existing Points Ledger once. A KPI that reads task points in this category counts them too."><select className={inputCls} value={form.category} onChange={(e) => set({ category: e.target.value })}><option value="">Choose</option>{(card?.categories || FALLBACK).filter((c) => !c.archived).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select></Field>
          </>
        )}
        {form.type !== "points" && !preset.eventId && (
          <Field label="KPI" required hint={form.employee && !card && !loaded.isLoading ? "This person has no KPI template in this month" : undefined}><select className={inputCls} value={form.metric ? `${form.template}|${form.metric}` : ""} onChange={(e) => { const [template, metric] = e.target.value.split("|"); set({ template, metric: metric || "", eventId: "" }); }}><option value="">{loaded.isLoading ? "Loading…" : "Choose"}</option>{lines.filter((l) => form.type === "metric" || l.events.length).map((l) => <option key={`${l.template}|${l.family}`} value={`${l.template}|${l.family}`}>{l.name} ({l.role})</option>)}</select></Field>
        )}
        {form.type === "metric" && line && <Field label="Correct figure" required hint={`Now ${figure(line.value, line)}. This changes the KPI only, not the points.`}><input type="number" min="0" step="any" className={inputCls} value={form.value} onChange={(e) => set({ value: e.target.value })} /></Field>}
        {form.type === "exception" && (preset.eventId ? <p className="text-sm text-slate-700">Leave out of the KPI: <b>{preset.eventTitle}</b></p> : line && (
          <Field label="Record to leave out" required><select className={inputCls} value={form.eventId} onChange={(e) => set({ eventId: e.target.value })}><option value="">Choose</option>{line.events.filter((e) => !e.excluded).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
        ))}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Reason" required><select className={inputCls} value={form.reasonCode} onChange={(e) => set({ reasonCode: e.target.value })}><option value="">Choose</option>{(options?.reasonCodes || []).map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></Field>
          <Field label="Where it was seen"><select className={inputCls} value={form.source} onChange={(e) => set({ source: e.target.value })}>{Object.entries(SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
        <Field label="What happened" required><textarea rows={3} className={inputCls} value={form.reason} onChange={(e) => set({ reason: e.target.value })} /></Field>
        <Field label="Evidence" required hint="A link to the task, report or file, or what proves it"><input className={inputCls} value={form.evidence} onChange={(e) => set({ evidence: e.target.value })} /></Field>
        {settled && !own && (
          <div className="bg-[#F0F6FF] rounded-xl px-3 py-2.5 text-xs text-slate-600">
            {preview.isFetching ? "Working out the change…" : preview.isError ? <span className="text-red-600">{errorText(preview.error)}</span> : (
              <>
                {form.type === "points" && <p>Points: <b className="text-slate-800">{before ? `${before.points} → ${after.points}` : `${form.points > 0 ? "+" : ""}${form.points}`}</b></p>}
                {before && <p>KPI score: <b className="text-slate-800">{score(before)} → {score(after)}</b></p>}
                {form.type === "points" && <p>{preview.data?.used} of {preview.data?.limit} adjusted points used this month</p>}
                {preview.data?.same && <p className="text-amber-700">The same adjustment is already {preview.data.same.status}</p>}
              </>
            )}
          </div>
        )}
      </div>
      <ConfirmModal isOpen={Boolean(same)} onClose={() => setSame(null)} busy={create.isPending} title="Send it anyway?" message={same} confirmLabel="Send anyway" onConfirm={() => { setSame(null); send(true); }} />
    </Drawer>
  );
};
// The standard categories, for someone without a scorecard this month
const FALLBACK = [["attendance", "Attendance & Discipline"], ["output", "Output & Productivity"], ["quality", "Quality & Accuracy"], ["timeliness", "Timeliness & Reliability"], ["ownership", "Ownership & Collaboration"], ["learning", "Learning & Improvement"]].map(([key, name]) => ({ key, name }));

export default AdjustmentForm;
