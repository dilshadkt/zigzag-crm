import React, { useState } from "react";
import { FiCheck, FiEye } from "react-icons/fi";
import { Field, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useCreateBatchPlan, usePreviewBatchPlan } from "../hooks/useAcademy";
import { fmtDay, todayKey } from "../utils";
import CategorySelect from "./CategorySelect";

const btnGhost = "px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5";

/**
 * The whole batch planned from its syllabus: preview the classes and dates,
 * untick any already covered, then create one faculty task per class.
 */
const BatchPlanPanel = ({ batch, categories, defaultCategory, trainers }) => {
  const preview = usePreviewBatchPlan();
  const create = useCreateBatchPlan();
  const [form, setForm] = useState({ fromDay: "", faculty: "", category: "" });
  const [exclude, setExclude] = useState([]);
  // classes per module changed here, over the syllabus's number
  const [counts, setCounts] = useState({});
  // the plan on screen, with the settings that made it
  const [plan, setPlan] = useState(null);

  const category = form.category || defaultCategory || "";

  const load = (nextExclude = exclude, nextCounts = counts) => {
    const body = {
      fromDay: form.fromDay || undefined,
      faculty: form.faculty || undefined,
      category: category || undefined,
      exclude: nextExclude,
      counts: nextCounts,
    };
    preview.mutate({ batchId: batch._id, ...body }, { onSuccess: (data) => setPlan({ ...data, body }) });
  };
  // a changed setting makes the preview out of date
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setPlan(null);
  };
  const toggle = (key) => {
    const next = exclude.includes(key) ? exclude.filter((k) => k !== key) : [...exclude, key];
    setExclude(next);
    load(next);
  };

  const applyCounts = (changes) => {
    const next = { ...counts, ...changes };
    setCounts(next);
    load(exclude, next);
  };
  const forecast = (plan?.modules || []).filter((m) => m.actual && m.actual.median !== m.classes);

  const sessions = plan?.sessions || [];
  const count = Math.min(sessions.length, plan?.perRequest || sessions.length);
  const busy = preview.isPending || create.isPending;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="From" hint="Empty = batch start or today">
          <input type="date" className={inputCls} min={todayKey()} value={form.fromDay} onChange={(e) => set({ fromDay: e.target.value })} />
        </Field>
        <Field label="Faculty">
          <select className={selectCls} value={form.faculty} onChange={(e) => set({ faculty: e.target.value })}>
            <option value="">Each module's faculty, else the trainer</option>
            {trainers.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <CategorySelect categories={categories} value={category} onChange={(value) => set({ category: value })} className="sm:col-span-2" />
      </div>
      <div className="flex justify-end">
        <button className={btnGhost} onClick={() => load()} disabled={busy}>
          <FiEye /> {preview.isPending ? "Working…" : "Preview plan"}
        </button>
      </div>

      {plan && (
        <div className="space-y-3" data-testid="batch-plan">
          <p className="text-sm text-slate-600">
            <b>{sessions.length}</b> class(es) to create
            {plan.endDay ? `, ${fmtDay(sessions[0].day)} to ${fmtDay(plan.endDay)}` : ""}
            {plan.batchEndDay ? ` · batch ends ${fmtDay(plan.batchEndDay)}` : ""}
            {plan.alreadyInTasks ? ` · ${plan.alreadyInTasks} already in Tasks` : ""}
            {plan.covered ? ` · ${plan.covered} already covered` : ""}
          </p>
          {plan.warnings.map((w) => (
            <p key={w} className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
              {w}
            </p>
          ))}
          {plan.skipped.length > 0 && (
            <p className="text-xs text-slate-500">Days passed over: {plan.skipped.map((s) => `${fmtDay(s.day)} (${s.reason})`).join(", ")}</p>
          )}
          {plan.modules.length > 0 && (
            <details className="rounded-xl border border-slate-100 px-3.5 py-2">
              <summary className="cursor-pointer text-sm font-semibold text-slate-700">
                Classes per module{forecast.length ? ` · earlier batches differ on ${forecast.length}` : ""}
              </summary>
              <ul className="mt-2 space-y-1.5">
                {plan.modules.map((m) => (
                  <li key={m._id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate text-slate-700">{m.title}</span>
                    <span className="text-xs text-slate-400">
                      syllabus {m.standard}
                      {m.actual ? ` · really took ${m.actual.median} (${m.actual.sample} batch${m.actual.sample === 1 ? "" : "es"})` : ""}
                    </span>
                    <input
                      key={m.classes}
                      type="number"
                      min={1}
                      max={200}
                      className={`${inputCls} !w-20 !py-1`}
                      defaultValue={m.classes}
                      disabled={busy}
                      aria-label={`Classes for ${m.title}`}
                      onBlur={(e) => {
                        const value = Number(e.target.value);
                        if (Number.isInteger(value) && value > 0 && value !== m.classes) applyCounts({ [m._id]: value });
                      }}
                    />
                  </li>
                ))}
              </ul>
              {forecast.length > 0 && (
                <button className={`${btnGhost} mt-2`} disabled={busy} onClick={() => applyCounts(Object.fromEntries(forecast.map((m) => [m._id, m.actual.median])))}>
                  Use what earlier batches took
                </button>
              )}
            </details>
          )}
          {sessions.length > 0 && (
            <ul className="max-h-80 overflow-y-auto divide-y divide-slate-50 rounded-xl border border-slate-100">
              {sessions.map((s) => (
                <li key={s.key} className="flex items-start gap-3 px-3.5 py-2">
                  <input type="checkbox" className="mt-1" checked onChange={() => toggle(s.key)} disabled={busy} aria-label={`Leave out ${s.moduleTitle} ${s.number}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-700">
                      {fmtDay(s.day)} · {s.moduleTitle} {s.number}/{s.of}
                    </p>
                    <p className="text-xs text-slate-400">
                      {s.faculty}
                      {s.topics.length ? ` · ${s.topics.join(", ")}` : ""}
                    </p>
                    {s.clashes.length > 0 && <p className="text-xs text-amber-700">Same faculty that day: {s.clashes.join(", ")}</p>}
                    {s.otherWork.tasks > 0 && (
                      <p className="text-xs text-slate-500">
                        {s.otherWork.tasks} other task{s.otherWork.tasks === 1 ? "" : "s"} due that day
                        {s.otherWork.minutes ? ` (${Math.round((s.otherWork.minutes / 60) * 10) / 10} h)` : ""}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {plan.excluded.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <span className="text-xs text-slate-500">Left out:</span>
              {plan.excluded.map((s) => (
                <button key={s.key} className="text-xs rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 hover:bg-slate-200" onClick={() => toggle(s.key)} disabled={busy}>
                  {s.moduleTitle} {s.number}/{s.of} +
                </button>
              ))}
            </div>
          )}
          {sessions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {sessions.length > count ? `${count} are created at a time. Preview again for the rest.` : "One task per class is sent to the faculty."}
              </p>
              <button
                className={btnPrimary}
                disabled={busy}
                onClick={() =>
                  create.mutate(
                    { batchId: batch._id, ...plan.body, expected: sessions.map((s) => ({ key: s.key, day: s.day })) },
                    { onSuccess: () => setPlan(null), onError: () => setPlan(null) }
                  )
                }
              >
                <FiCheck /> {create.isPending ? "Creating…" : `Approve and create ${count}`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BatchPlanPanel;
