import React from "react";
import { selectCls } from "../../accounts/components/ui";
import { useCourses } from "../hooks/useAcademy";

// "12.CAREER PREPARATION" and "Career Preparation" are the same module in two courses
const titleKey = (title) => String(title || "").toLowerCase().replace(/^[\s\d.)-]+/, "").replace(/[^a-z0-9]+/g, " ").trim();

/** What the API needs from the picked batches. */
export const combineBody = (picked) => Object.entries(picked).map(([batch, p]) => ({ batch, module: p.module || undefined }));

/** The module of `course` with this title, if it has one. */
const sameModule = (course, title) => (title ? course.syllabus?.find((m) => titleKey(m.title) === titleKey(title))?._id || "" : "");

/** Follows a change of the class's own module in every batch picked. */
export const matchModules = (picked, title) =>
  Object.fromEntries(Object.entries(picked).map(([id, p]) => [id, { ...p, module: sameModule(p.course, title) }]));

/**
 * Other batches sitting in the same class. They share one faculty task, so its
 * hours and points count once; attendance and syllabus stay with each batch.
 * picked: { batchId: { course, module } }
 */
const CombineBatches = ({ batch, moduleTitle, picked, onChange }) => {
  const { data } = useCourses();
  const options = (data?.courses || []).flatMap((course) =>
    course.batches.filter((b) => b._id !== batch._id && b.status !== "completed").map((b) => ({ ...b, course }))
  );
  if (!options.length) return null;

  const toggle = (b) => {
    const { [b._id]: had, ...rest } = picked;
    onChange(had ? rest : { ...picked, [b._id]: { course: b.course, module: sameModule(b.course, moduleTitle) } });
  };

  return (
    <fieldset className="sm:col-span-2" data-testid="combine-batches">
      <legend className="text-xs font-semibold text-slate-600">Combined with</legend>
      <p className="text-xs text-slate-400 mb-1.5">
        Tick the batches sitting in this same class. The faculty gets one task. Attendance, syllabus and feedback stay separate for each batch.
      </p>
      <ul className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-50">
        {options.map((b) => {
          const own = picked[b._id];
          return (
            <li key={b._id} className="px-3 py-2 space-y-1.5">
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" className="mt-1" checked={Boolean(own)} onChange={() => toggle(b)} />
                <span>
                  {b.course.name} · {b.name}
                  {b.timing ? <span className="text-slate-400"> · {b.timing}</span> : null}
                </span>
              </label>
              {own && b.course.syllabus?.length > 0 && (
                <select
                  className={selectCls}
                  value={own.module}
                  aria-label={`Module for ${b.course.name} ${b.name}`}
                  onChange={(e) => onChange({ ...picked, [b._id]: { ...own, module: e.target.value } })}
                >
                  <option value="">Whole batch (no module)</option>
                  {b.course.syllabus.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
};

export default CombineBatches;
