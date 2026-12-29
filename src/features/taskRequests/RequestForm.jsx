import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import { useGetHolidays, useGetWorkSchedule, useResolveTaskFlow } from "../../api/hooks";
import { computeFlowDatesWithSchedule, toDayValue } from "../../utils/workingDayUtils";
import { Drawer, Field, btnGhost, btnPrimary, inputCls } from "../accounts/components/ui";
import SimilarWork from "./SimilarWork";
import StagesEditor from "./StagesEditor";
import { errorText, usePeople, usePreview, useRequestOptions, useSaveRequest, useSimilarWork } from "./api";
import { KINDS, PRIORITIES, idOf, isStrong, useSettled } from "./utils";

const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
const EMPTY = [];

const blank = (today) => ({
  kind: "individual", place: "", taskCategory: "", event: "", deliverable: "", occurrence: "", title: "", customTitle: false,
  description: "", hours: "", priority: "Medium", startDay: today, dueDay: today, requiresWorkLink: true, taskFlow: "", stages: [],
  target: null, newReason: "",
});

const formOf = (r) => ({
  ...Object.fromEntries(Object.keys(blank("")).map((key) => [key, r[key] ?? blank("")[key]])),
  place: r.project ? `p:${idOf(r.project)}` : r.department ? `d:${idOf(r.department)}` : "",
  taskCategory: idOf(r.taskCategory),
  taskFlow: idOf(r.taskFlow),
  hours: r.estimateMinutes ? String(r.estimateMinutes / 60) : "",
  stages: (r.stages || []).map((s) => ({ ...s, flowIndex: s.flowIndex ?? null, assignee: idOf(s.assignee) })),
  target: r.targetTask ? { _id: idOf(r.targetTask), title: r.targetTask.title } : null,
});

/** The request body, or null while something needed is missing. */
const bodyOf = (f) => {
  const [type, id] = f.place.split(":");
  const minutes = Math.round(Number(f.hours) * 60);
  if (!f.taskCategory || !f.deliverable.trim() || !f.startDay || !f.dueDay) return null;
  if (f.kind === "contribution" ? !f.target : !id) return null;
  if (f.kind === "workflow" ? !f.taskFlow || !f.stages.length || f.stages.some((s) => !s.taskName.trim()) : !(minutes > 0)) return null;
  return {
    kind: f.kind,
    project: type === "p" ? id : null,
    department: type === "d" ? id : null,
    targetTask: f.target?._id || null,
    taskCategory: f.taskCategory, event: f.event, deliverable: f.deliverable, occurrence: f.occurrence,
    title: f.title, customTitle: f.customTitle, description: f.description, priority: f.priority,
    estimateMinutes: f.kind === "workflow" ? null : minutes,
    startDay: f.startDay, dueDay: f.dueDay, requiresWorkLink: f.requiresWorkLink,
    taskFlow: f.kind === "workflow" ? f.taskFlow : null,
    stages: f.kind === "workflow" ? f.stages.map(({ taskName, flowIndex, assignee, startDay, dueDay }) => ({ taskName, flowIndex, assignee: assignee || null, startDay, dueDay })) : [],
  };
};

const RequestForm = ({ isOpen, request, onClose }) => {
  const { user, companyId } = useAuth();
  const company = companyId || user?.company;
  const { data: options, isError, error } = useRequestOptions(isOpen);
  const { data: people } = usePeople(isOpen);
  const { data: schedule } = useGetWorkSchedule(company);
  const { data: holidays } = useGetHolidays(company);
  const save = useSaveRequest();
  const [form, setForm] = useState(() => blank(""));
  const [search, setSearch] = useState("");
  const [refused, setRefused] = useState(null); // matches the server answered with
  const clientKey = useRef("");
  const today = options?.today || "";

  useEffect(() => {
    if (!isOpen) return;
    clientKey.current = newKey();
    setSearch("");
    setRefused(null);
    setForm(request ? formOf(request) : blank(""));
  }, [isOpen, request]);
  // Today comes from the server, after the form has opened; nothing typed is lost
  useEffect(() => {
    if (isOpen && today) setForm((f) => (f.startDay ? f : { ...f, startDay: today, dueDay: today }));
  }, [isOpen, today]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const [placeType, placeId] = form.place.split(":");
  const flow = options?.flows.find((f) => idOf(f) === form.taskFlow);

  // Who would do each stage, from the client's team; used where nobody is chosen yet
  const { data: owners } = useResolveTaskFlow(company, isOpen && form.kind === "workflow" ? form.taskFlow : "", placeType === "p" ? placeId : null);
  useEffect(() => {
    if (!owners?.length) return;
    setForm((f) => ({
      ...f,
      stages: f.stages.map((s) => (s.assignee || s.flowIndex === null ? s : { ...s, assignee: idOf(owners[s.flowIndex]?.assignee) })),
    }));
  }, [owners]);

  const planned = (stages, startDay, dueDay) => {
    const dates = computeFlowDatesWithSchedule(startDay, dueDay, stages.map((s) => ({ ...s, weightage: flowWeight(s) })), schedule?.weeklyOffs || EMPTY, holidays || EMPTY);
    return stages.map((s, i) => (dates[i] ? { ...s, startDay: toDayValue(dates[i].startDate), dueDay: toDayValue(dates[i].dueDate) } : s));
  };
  const flowWeight = (stage) => flow?.stages[stage.flowIndex]?.weightage ?? 1;

  const chooseFlow = (id) => {
    const chosen = options.flows.find((f) => idOf(f) === id);
    const stages = (chosen?.stages || []).map((s, index) => ({ taskName: s.taskName, flowIndex: index, assignee: "", weightage: s.weightage, startDay: form.startDay, dueDay: form.dueDay }));
    const dates = computeFlowDatesWithSchedule(form.startDay, form.dueDay, stages, schedule?.weeklyOffs || EMPTY, holidays || EMPTY);
    set({ taskFlow: id, stages: stages.map((s, i) => (dates[i] ? { ...s, startDay: toDayValue(dates[i].startDate), dueDay: toDayValue(dates[i].dueDate) } : s)) });
  };
  const changeDates = (patch) =>
    setForm((f) => {
      const next = { ...f, ...patch };
      if (next.startDay && next.dueDay && next.startDay > next.dueDay) next.dueDay = next.startDay;
      if (next.stages.length && next.startDay && next.dueDay) next.stages = planned(next.stages, next.startDay, next.dueDay);
      return next;
    });

  const looking = form.kind === "contribution" && !form.target;
  const typed = looking ? search.trim() : form.deliverable.trim();
  const work = useSettled(
    isOpen && placeId && typed.length >= 3 && form.kind !== "contribution"
      ? { project: placeType === "p" ? placeId : null, department: placeType === "d" ? placeId : null, taskCategory: form.taskCategory || null, event: form.event, deliverable: typed, occurrence: form.occurrence, title: form.customTitle ? form.title : "", month: form.dueDay.slice(0, 7), dueDay: form.dueDay }
      : isOpen && looking && placeId && typed.length >= 3
        ? { project: placeType === "p" ? placeId : null, department: placeType === "d" ? placeId : null, title: typed, month: form.dueDay.slice(0, 7), dueDay: form.dueDay }
        : null
  );
  const { data: found, isFetching: searching } = useSimilarWork(work);
  // When editing, the request itself is not a match
  const matches = useMemo(() => {
    if (!work && !refused) return EMPTY;
    const all = [...(refused || EMPTY), ...(found || EMPTY)].filter((m) => m._id !== idOf(request));
    return all.filter((m, i) => all.findIndex((x) => x._id === m._id) === i);
  }, [work, refused, found, request]);
  const strong = form.kind !== "contribution" && matches.some(isStrong);

  const body = bodyOf(form);
  const settledBody = useSettled(isOpen && body ? { ...body, requestId: request?._id } : null);
  const preview = usePreview(settledBody);
  const warnings = settledBody && !preview.isError ? preview.data?.warnings || EMPTY : EMPTY;

  const joinTask = (match) => {
    setRefused(null);
    set({ kind: "contribution", target: { _id: match._id, title: match.title }, place: "", stages: [], taskFlow: "" });
  };

  const submit = (e) => {
    e?.preventDefault();
    if (save.isPending) return;
    if (!body) {
      toast.error("Fill in the fields marked with *");
      return;
    }
    if (strong && !form.newReason.trim()) {
      toast.error("Say why this is separate from the work found, or use the existing task");
      return;
    }
    // A failure is shown by the mutation; the form stays open to try again
    save
      .mutateAsync({ id: request?._id, data: { ...body, clientKey: clientKey.current, newReason: form.newReason, seenMatches: matches.map((m) => m._id) } })
      .then(onClose)
      .catch((err) => {
        if (err?.code === "SIMILAR_WORK") {
          setRefused(err.matches);
          toast.error(err.message);
        }
      });
  };

  const categories = useMemo(() => {
    const groups = new Map();
    (options?.categories || []).filter((c) => !c.coversWork).forEach((c) => {
      const name = options.departments.find((d) => idOf(d) === idOf(c.department))?.name || "Other";
      groups.set(name, [...(groups.get(name) || []), c]);
    });
    return [...groups].sort(([a], [b]) => (a === "Other") - (b === "Other") || a.localeCompare(b));
  }, [options]);

  const chooseCategory = (id) => {
    const minutes = options.categories.find((c) => idOf(c) === id)?.time;
    set({ taskCategory: id, ...(!form.hours && minutes ? { hours: String(Math.round((minutes / 60) * 100) / 100) } : {}) });
  };

  const placeSelect = (
    <Field label="Client or internal" required>
      <select className={inputCls} value={form.place} onChange={(e) => set({ place: e.target.value })}>
        <option value="">Choose</option>
        <optgroup label="Your clients">{options?.projects.filter((p) => p.mine).map((p) => <option key={p._id} value={`p:${p._id}`}>{p.name}</option>)}</optgroup>
        <optgroup label="Internal work">{options?.departments.map((d) => <option key={d._id} value={`d:${d._id}`}>{d.name} department</option>)}</optgroup>
        <optgroup label="Other clients">{options?.projects.filter((p) => !p.mine).map((p) => <option key={p._id} value={`p:${p._id}`}>{p.name}</option>)}</optgroup>
      </select>
    </Field>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={request ? "Change request" : "Request a task"}
      subtitle="It becomes a task once it is approved"
      footer={
        <>
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={submit} disabled={save.isPending || looking || !options}>{save.isPending ? "Sending…" : request ? "Save changes" : "Send request"}</button>
        </>
      }
    >
      {isError && <p className="mb-4 text-sm text-red-600">{errorText(error)}</p>}
      <form onSubmit={submit} className="space-y-4">
        <Field label="What kind of work is it?" group>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="group" aria-label="Kind of work">
            {KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={form.kind === k.value}
                onClick={() => { setRefused(null); set({ kind: k.value, target: null }); }}
                className={`text-left p-3 rounded-xl border transition-colors ${form.kind === k.value ? "bg-[#ECF3FF] border-[#3F8CFF]/40" : "bg-white border-slate-200 hover:bg-slate-50"}`}
              >
                <span className={`block text-sm font-semibold ${form.kind === k.value ? "text-[#3F8CFF]" : "text-slate-700"}`}>{k.label}</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">{k.hint}</span>
              </button>
            ))}
          </div>
        </Field>

        {looking ? (
          <>
            {placeSelect}
            <Field label="Name of the task" required hint="Type a few words of its name, then choose it below">
              <input className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} />
            </Field>
            <SimilarWork matches={matches.filter((m) => m.type === "task")} title="Tasks found" action={{ label: "Add my part", onClick: joinTask }} />
            {work && !searching && !matches.length && <p className="text-xs text-slate-500">No task found that you can open. Try other words, or ask for a new task.</p>}
          </>
        ) : (
          <>
            {form.kind === "contribution" ? (
              <div className="rounded-xl bg-slate-50 px-3 py-2 flex items-center justify-between gap-3">
                <p className="text-sm text-slate-700 min-w-0 break-words">Part of <b>{form.target.title}</b></p>
                <button type="button" className="text-xs font-semibold text-[#3F8CFF] shrink-0" onClick={() => set({ target: null })}>Change</button>
              </div>
            ) : placeSelect}
            <Field label="Category" required>
              <select className={inputCls} value={form.taskCategory} onChange={(e) => chooseCategory(e.target.value)}>
                <option value="">Choose</option>
                {categories.map(([name, list]) => (
                  <optgroup key={name} label={name}>{list.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</optgroup>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="What will be delivered?" required>
                <input className={inputCls} maxLength={120} value={form.deliverable} onChange={(e) => set({ deliverable: e.target.value })} placeholder="Poster 01" />
              </Field>
              <Field label="Campaign, event or batch">
                <input className={inputCls} maxLength={120} value={form.event} onChange={(e) => set({ event: e.target.value })} placeholder="New Year Campaign" />
              </Field>
            </div>
            <Field label="Which one, if it repeats" hint="So next week's is not taken for this one">
              <input className={inputCls} maxLength={60} value={form.occurrence} onChange={(e) => set({ occurrence: e.target.value })} placeholder="Week 2" />
            </Field>

            {form.kind !== "contribution" && (
              <SimilarWork matches={matches} text={strong ? "If it is the same work, use that task instead of asking for a new one." : ""} action={{ label: "Add my part to it", onClick: joinTask }} />
            )}
            {strong && (
              <Field label="Why is this separate?" required hint="For example a revision, another size, or the next occurrence">
                <input className={inputCls} maxLength={500} value={form.newReason} onChange={(e) => set({ newReason: e.target.value })} />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Start" required><input type="date" min={request && form.startDay < today ? form.startDay : today} className={inputCls} value={form.startDay} onChange={(e) => changeDates({ startDay: e.target.value })} /></Field>
              <Field label="Due" required><input type="date" min={form.startDay || today} className={inputCls} value={form.dueDay} onChange={(e) => changeDates({ dueDay: e.target.value })} /></Field>
            </div>
            {form.kind === "workflow" ? (
              <>
                <Field label="Task flow" required>
                  <select className={inputCls} value={form.taskFlow} onChange={(e) => chooseFlow(e.target.value)}>
                    <option value="">Choose</option>
                    {options?.flows.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
                  </select>
                </Field>
                {form.stages.length > 0 && (
                  <Field label="Stages" group hint="Suggested people and dates. The reviewer can change them.">
                    <StagesEditor stages={form.stages} onChange={(stages) => set({ stages })} people={people} warnings={warnings} min={form.startDay} max={form.dueDay} />
                  </Field>
                )}
              </>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              {form.kind !== "workflow" && (
                <Field label="Hours needed" required><input type="number" min="0" step="any" inputMode="decimal" className={inputCls} value={form.hours} onChange={(e) => set({ hours: e.target.value })} /></Field>
              )}
              <Field label="Priority">
                <select className={inputCls} value={form.priority} onChange={(e) => set({ priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
              </Field>
            </div>
            <Field label="Description"><textarea className={inputCls} rows={3} maxLength={5000} value={form.description} onChange={(e) => set({ description: e.target.value })} /></Field>
            {form.kind !== "workflow" && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={form.requiresWorkLink} onChange={(e) => set({ requiresWorkLink: e.target.checked })} />
                A link to the finished work is needed as proof
              </label>
            )}

            {settledBody && preview.isError && <p className="text-sm text-red-600" role="alert">{errorText(preview.error)}</p>}
            {body && preview.data && !preview.isError && (
              <Field label="Task name" group>
                {form.customTitle ? (
                  <div className="flex gap-2">
                    <input className={inputCls} maxLength={300} aria-label="Task name" value={form.title} onChange={(e) => set({ title: e.target.value })} />
                    <button type="button" className="text-xs font-semibold text-[#3F8CFF] shrink-0" onClick={() => set({ customTitle: false, title: "" })}>Use the usual name</button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                    <p className="text-sm font-semibold text-slate-800 break-words min-w-0" data-testid="task-name">{preview.data.title}</p>
                    <button type="button" className="text-xs font-semibold text-[#3F8CFF] shrink-0" onClick={() => set({ customTitle: true, title: preview.data.title })}>Edit</button>
                  </div>
                )}
              </Field>
            )}
            {warnings.some((w) => w.stage === null) && (
              <ul className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800 space-y-1" data-testid="warnings">
                {warnings.filter((w) => w.stage === null).map((w) => <li key={w.code + w.text}>{w.text}</li>)}
              </ul>
            )}
          </>
        )}
      </form>
    </Drawer>
  );
};

export default RequestForm;
