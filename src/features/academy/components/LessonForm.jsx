import React, { useState } from "react";
import { FiCheck, FiPlusCircle } from "react-icons/fi";
import { Field, btnPrimary, inputCls } from "../../accounts/components/ui";
import { useSaveLesson } from "../hooks/useAcademy";

const PLAN = [
  ["objective", "Objective"],
  ["resources", "Learning resources"],
  ["activities", "Activities"],
  ["assignment", "Assignment"],
];

/**
 * One class's lesson plan and, from its day on, what was really taught.
 * Topics ticked here are ticked in the batch syllabus as well (only this
 * batch's, when the class is combined).
 */
const LessonForm = ({ task, batchId, module, today, canEdit, onExtra }) => {
  const save = useSaveLesson();
  const lesson = task.lesson || {};
  const held = task.day <= today;
  const topics = (module?.topics || []).map((title, i) => ({ title, id: module.topicIds?.[i] })).filter((t) => t.id);
  // before anything is recorded, suggest the topics planned for this class
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(PLAN.map(([key]) => [key, lesson[key] || ""])),
    notes: lesson.notes || "",
    evidenceUrl: lesson.evidenceUrl || "",
    actualMinutes: lesson.actualMinutes || "",
    coveredTopics: lesson.recordedAt ? lesson.coveredTopics || [] : topics.filter((t) => task.topics.includes(t.title)).map((t) => t.id),
  }));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggle = (id) =>
    set({ coveredTopics: form.coveredTopics.includes(id) ? form.coveredTopics.filter((x) => x !== id) : [...form.coveredTopics, id] });

  const submit = (recordTaught) => {
    const { coveredTopics, actualMinutes, ...rest } = form;
    save.mutate({ taskId: task._id, batch: batchId, ...rest, ...(recordTaught ? { coveredTopics, actualMinutes: Number(actualMinutes) || 0 } : {}) });
  };

  return (
    <div className="mt-3 rounded-xl bg-slate-50 p-3 space-y-3" data-testid="lesson-form">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PLAN.map(([key, label]) => (
          <Field key={key} label={label}>
            <input className={inputCls} value={form[key]} maxLength={1000} disabled={!canEdit} onChange={(e) => set({ [key]: e.target.value })} />
          </Field>
        ))}
      </div>
      {task.combinedWith?.length > 0 && (
        <p className="text-xs text-slate-500">The plan, minutes and notes are shared by the combined batches. Topics taught are for this batch only.</p>
      )}
      {held ? (
        <>
          {topics.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1">Topics taught</p>
              <div className="grid sm:grid-cols-2 gap-1">
                {topics.map((t) => (
                  <label key={t.id} className="flex items-start gap-2 text-sm text-slate-700">
                    <input type="checkbox" className="mt-1" checked={form.coveredTopics.includes(t.id)} disabled={!canEdit} onChange={() => toggle(t.id)} />
                    {t.title}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Minutes taught">
              <input type="number" min={0} max={1440} className={inputCls} value={form.actualMinutes} disabled={!canEdit} onChange={(e) => set({ actualMinutes: e.target.value })} />
            </Field>
            <Field label="Evidence link" hint="Optional: photo, recording or notes">
              <input className={inputCls} value={form.evidenceUrl} disabled={!canEdit} onChange={(e) => set({ evidenceUrl: e.target.value })} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <input className={inputCls} value={form.notes} maxLength={2000} disabled={!canEdit} onChange={(e) => set({ notes: e.target.value })} />
            </Field>
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-500">What was taught can be recorded from the day of the class.</p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {held && onExtra && task.module && (
          <button className="px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-white inline-flex items-center gap-1.5" onClick={onExtra}>
            <FiPlusCircle /> Needs another class
          </button>
        )}
        {canEdit && (
          <button className={btnPrimary} disabled={save.isPending} onClick={() => submit(held)}>
            <FiCheck /> {save.isPending ? "Saving…" : "Save lesson"}
          </button>
        )}
      </div>
    </div>
  );
};

export default LessonForm;
