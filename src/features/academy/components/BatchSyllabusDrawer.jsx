import React, { useEffect, useRef, useState } from "react";
import { ConfirmModal, Drawer, EmptyState, ErrorState, Spinner, selectCls } from "../../accounts/components/ui";
import { FiBookOpen } from "react-icons/fi";
import { useBatchSyllabus, useSetBatchSyllabus, useSetModuleFaculty, useTrainers } from "../hooks/useAcademy";
import { durationText, fmtDay } from "../utils";

const Tick = ({ checked, partial = false, ...props }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = partial && !checked;
  }, [partial, checked]);
  return <input ref={ref} type="checkbox" checked={checked} className="w-[18px] h-[18px] shrink-0 accent-emerald-600 cursor-pointer disabled:cursor-default" {...props} />;
};

/**
 * How many students ticked "covered and understood" for an item the faculty
 * marked as taught. Amber when fewer than half did. Opens the names of who
 * has not.
 */
const Understood = ({ confirmedBy = [], students = [], done }) => {
  const [open, setOpen] = useState(false);
  if (!students.length || (!done && !confirmedBy.length)) return null;
  const count = confirmedBy.length;
  const low = done && count / students.length < 0.5;
  const mine = new Set(confirmedBy);
  const missing = students.filter((st) => !mine.has(String(st._id)));
  return (
    <span className="relative shrink-0">
      <button
        type="button"
        onClick={(ev) => {
          ev.preventDefault();
          setOpen((o) => !o);
        }}
        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${low ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}
        title="Students who confirmed they understood this topic"
        aria-expanded={open}
      >
        {count}/{students.length} understood
      </button>
      {open && (
        // inside the topic's label: a click here must not tick the topic
        <span
          className="absolute right-0 top-full mt-1 z-10 w-56 rounded-xl border border-slate-200 bg-white p-2.5 shadow-lg text-left"
          onClick={(ev) => ev.preventDefault()}
        >
          <span className="block text-[11px] font-bold text-slate-600 mb-1">{missing.length ? "Not confirmed yet" : "Everyone confirmed"}</span>
          {missing.map((st) => (
            <span key={st._id} className="block text-xs text-slate-600 truncate">
              {st.name} <span className="text-slate-400">{st.studentId}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
};

/** Who teaches a module in this batch; empty means the batch trainer. */
const FacultyPicker = ({ batchId, module: m, trainerName, canAssign }) => {
  const { data } = useTrainers();
  const save = useSetModuleFaculty();
  const people = data?.trainers || [];
  const value = m.facultyAssigned ? m.faculty._id : "";

  if (!canAssign) {
    return (
      <p className="px-3.5 pb-3 text-xs text-slate-500">
        Faculty: <span className="font-semibold text-slate-700">{m.faculty?.name || "Not assigned"}</span>
      </p>
    );
  }
  return (
    <label className="flex flex-wrap items-center gap-2 px-3.5 pb-3">
      <span className="pl-[30px] text-xs font-semibold text-slate-500">Faculty</span>
      <select
        className={`${selectCls} !w-auto !py-1.5 !text-xs min-w-[220px]`}
        value={value}
        disabled={save.isPending}
        onChange={(e) => save.mutate({ id: batchId, module: m._id, faculty: e.target.value || null })}
        aria-label={`Faculty for ${m.title}`}
      >
        <option value="">{trainerName ? `Batch trainer (${trainerName})` : "Not assigned"}</option>
        {people.map((t) => (
          <option key={t._id} value={t._id}>
            {t.name}
            {t.position ? ` · ${t.position}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
};

/** Per batch: who teaches each module, and what has been covered. Saves at once. */
const BatchSyllabusDrawer = ({ batchId, canMark, canAssign, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useBatchSyllabus(batchId);
  const set = useSetBatchSyllabus();
  const [confirm, setConfirm] = useState(null); // module to un-complete
  if (!batchId) return null;

  const syllabus = data?.syllabus;
  const mark = (items, done, options) => set.mutate({ id: batchId, items, done }, options);
  const itemsOf = (m) => (m.topics.length ? m.topics.map((t) => t._id) : [m._id]);
  const busy = set.isPending || !canMark;

  return (
    <>
      <Drawer
        isOpen
        onClose={onClose}
        title="Syllabus & faculty"
        subtitle={data ? `${data.course.name} · ${data.batch.name}` : ""}
        width="max-w-2xl"
      >
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !syllabus?.modules.length ? (
          <EmptyState icon={FiBookOpen} title="No syllabus yet" text="Add modules with the Syllabus button on the course, then tick them here as you teach." />
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-end justify-between gap-3 mb-2">
                <p className="text-sm font-bold text-slate-800">
                  {syllabus.modulesDone} of {syllabus.modulesTotal} modules completed
                </p>
                <p className="text-xl font-bold text-emerald-600 tabular-nums">{syllabus.percent}%</p>
              </div>
              <div className="h-2 rounded-full bg-white overflow-hidden">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${syllabus.percent}%` }} />
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                {canMark ? "Tick topics as you teach them. Students see this on their portal." : "You can view this but not change it."}{" "}
                Students then confirm each covered topic they understood; the count shows beside it.
              </p>
            </div>

            {syllabus.modules.map((m, index) => (
              <section key={m._id} className={`rounded-2xl border ${m.completed ? "border-emerald-200 bg-emerald-50/30" : "border-slate-200"}`}>
                <label className="flex items-start gap-3 p-3.5 cursor-pointer">
                  <Tick
                    checked={m.completed}
                    partial={m.done > 0}
                    disabled={busy}
                    onChange={() => (m.completed ? setConfirm(m) : mark(itemsOf(m), true))}
                    aria-label={`Mark module ${m.title} as completed`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-slate-800">
                      {index + 1}. {m.title}
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {[durationText(m), m.topics.length ? `${m.done} of ${m.total} topics` : ""].filter(Boolean).join(" · ")}
                    </span>
                    {m.description && <span className="block text-xs text-slate-500 mt-1">{m.description}</span>}
                  </span>
                  {m.topics.length === 0 && <Understood confirmedBy={m.confirmedBy} students={data.students} done={m.completed} />}
                  {m.completed ? (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-semibold">
                      Completed {fmtDay(m.completedAt)}
                    </span>
                  ) : (
                    canMark && <span className="shrink-0 text-[11px] font-semibold text-[#3F8CFF]">Mark completed</span>
                  )}
                </label>
                <FacultyPicker batchId={batchId} module={m} trainerName={data.batch.trainerName} canAssign={canAssign} />
                {m.topics.length > 0 && (
                  <ul className="border-t border-slate-100 py-1">
                    {m.topics.map((t) => (
                      <li key={t._id}>
                        <label className="flex items-center gap-3 pl-9 pr-3.5 py-1.5 cursor-pointer hover:bg-slate-50">
                          <Tick checked={t.done} disabled={busy} onChange={() => mark([t._id], !t.done)} />
                          <span className={`min-w-0 flex-1 text-sm ${t.done ? "text-slate-800" : "text-slate-600"}`}>{t.title}</span>
                          <Understood confirmedBy={t.confirmedBy} students={data.students} done={t.done} />
                          {t.done && <span className="text-[11px] text-slate-400">{fmtDay(t.completedAt)}</span>}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}
      </Drawer>
      <ConfirmModal
        isOpen={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title="Mark as not completed?"
        message={`All ticks for "${confirm?.title}" in this batch, with their dates, will be cleared.`}
        confirmLabel="Clear ticks"
        busy={set.isPending}
        onConfirm={() => mark(itemsOf(confirm), false, { onSuccess: () => setConfirm(null) })}
      />
    </>
  );
};

export default BatchSyllabusDrawer;
