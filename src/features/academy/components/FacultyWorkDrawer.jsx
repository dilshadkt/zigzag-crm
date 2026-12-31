import React, { useState } from "react";
import { FiBriefcase, FiSend, FiTrash2 } from "react-icons/fi";
import { ConfirmModal, Drawer, EmptyState, ErrorState, Field, SegmentedTabs, Spinner, StatusBadge, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useCreateFacultyWork, useDeleteFacultyWork, useFacultyWork, useTrainers } from "../hooks/useAcademy";
import { CLASS_DAYS, fmtDay, todayKey } from "../utils";
import BatchPlanPanel from "./BatchPlanPanel";
import CategorySelect from "./CategorySelect";
import CombineBatches, { combineBody, matchModules } from "./CombineBatches";
import { useAuth } from "../../../hooks/useAuth";
import LessonForm from "./LessonForm";
import ReschedulePanel from "./ReschedulePanel";

const MODES = [
  { value: "send", label: "Send dates" },
  { value: "plan", label: "Plan from syllabus" },
  { value: "move", label: "Move classes" },
];

const KIND_LABELS = { class: "Class", practical: "Practical session", guest: "Guest lecture", special: "Special class", duty: "Academic duty" };

// Main Tasks statuses, as people see them on the board
const TASK_STATUS = {
  todo: { label: "To do", cls: "bg-slate-100 text-slate-600" },
  "in-progress": { label: "In progress", cls: "bg-blue-50 text-blue-700" },
  paused: { label: "Paused", cls: "bg-amber-50 text-amber-700" },
  "on-hold": { label: "On hold", cls: "bg-amber-50 text-amber-700" },
  "on-review": { label: "In review", cls: "bg-violet-50 text-violet-700" },
  "re-work": { label: "Rework", cls: "bg-red-50 text-red-700" },
  completed: { label: "Completed", cls: "bg-emerald-50 text-emerald-700" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
  "client-approved": { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
};

const emptyForm = () => ({ kind: "class", module: "", faculty: "", category: "", fromDay: todayKey(), toDay: todayKey(), hours: "", title: "", notes: "", combine: {} });

/**
 * A batch's classes, practicals and duties in the main Tasks module: the
 * faculty sees them on their board and calendar, and they count in their
 * performance like any other task.
 */
const FacultyWorkDrawer = ({ batch, course, canManage, canRecord, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useFacultyWork(batch?._id);
  const { data: trainerData } = useTrainers();
  const { user } = useAuth();
  const create = useCreateFacultyWork();
  const remove = useDeleteFacultyWork();
  const [form, setForm] = useState(emptyForm);
  const [mode, setMode] = useState("send");
  const [openLesson, setOpenLesson] = useState(null); // task whose lesson is open
  const [extraFor, setExtraFor] = useState(null); // class that needs another one
  const [removing, setRemoving] = useState(null); // combined class about to be removed
  const [clashes, setClashes] = useState([]); // classes just sent beside another one
  if (!batch) return null;

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const modules = course?.syllabus || [];
  const days = (batch.classDays || []).map((d) => CLASS_DAYS.find(([k]) => k === d)?.[1]).filter(Boolean);
  const isDuty = form.kind === "duty";
  const tasks = data?.tasks || [];
  const categories = data?.categories || [];
  const category = form.category || data?.defaultCategories?.[form.kind] || "";

  const submit = () =>
    create.mutate(
      {
        batchId: batch._id,
        kind: form.kind,
        module: form.module || undefined,
        faculty: form.faculty || undefined,
        category: category || undefined,
        fromDay: form.fromDay,
        toDay: form.toDay,
        hours: form.hours === "" ? undefined : Number(form.hours),
        title: form.title || undefined,
        notes: form.notes || undefined,
        combine: isDuty ? undefined : combineBody(form.combine),
      },
      {
        onSuccess: (d) => {
          set({ title: "", notes: "" });
          setClashes(d.clashes || []);
        },
      }
    );

  return (
    <Drawer isOpen onClose={onClose} title="Faculty tasks" subtitle={`${course?.name || ""} · ${batch.name}`} width="max-w-2xl">
      <div className="space-y-5">
        {canManage && <SegmentedTabs value={mode} onChange={setMode} tabs={MODES} />}

        {canManage && mode === "plan" && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <BatchPlanPanel
              key={batch._id}
              batch={batch}
              categories={categories}
              defaultCategory={data?.defaultCategories?.class}
              trainers={trainerData?.trainers || []}
            />
          </section>
        )}

        {canManage && mode === "move" && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <ReschedulePanel key={`${batch._id}${extraFor?._id || ""}`} batch={batch} closedDays={data?.closedDays || []} extraFor={extraFor} onExtraDone={() => setExtraFor(null)} />
          </section>
        )}

        {canManage && mode === "send" && (
          <section className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-800">Send to Tasks</p>
              <SegmentedTabs
                value={form.kind}
                onChange={(kind) => set({ kind, category: "" })}
                tabs={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Module" hint="Optional">
                <select className={selectCls} value={form.module} onChange={(e) => set({ module: e.target.value, combine: matchModules(form.combine, modules.find((m) => m._id === e.target.value)?.title) })}>
                  <option value="">Whole batch</option>
                  {modules.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Faculty">
                <select className={selectCls} value={form.faculty} onChange={(e) => set({ faculty: e.target.value })}>
                  <option value="">{form.module ? "The module's faculty" : `Batch trainer${batch.trainerName ? ` (${batch.trainerName})` : ""}`}</option>
                  {(trainerData?.trainers || []).map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                      {t.position ? ` · ${t.position}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={isDuty ? "Starts" : "From"} required>
                <input type="date" className={inputCls} value={form.fromDay} onChange={(e) => set({ fromDay: e.target.value, toDay: form.toDay < e.target.value ? e.target.value : form.toDay })} />
              </Field>
              <Field label={isDuty ? "Due" : "To"} required>
                <input type="date" className={inputCls} value={form.toDay} min={form.fromDay} onChange={(e) => set({ toDay: e.target.value })} />
              </Field>
              {!isDuty && (
                <CombineBatches
                  batch={batch}
                  moduleTitle={modules.find((m) => m._id === form.module)?.title}
                  picked={form.combine}
                  onChange={(combine) => set({ combine })}
                />
              )}
              <CategorySelect categories={categories} value={category} onChange={(value) => set({ category: value })} className="sm:col-span-2" />
              <Field label="Title" hint="Optional" className="sm:col-span-2">
                <input
                  className={inputCls}
                  value={form.title}
                  maxLength={150}
                  onChange={(e) => set({ title: e.target.value })}
                  placeholder={isDuty ? "e.g. Prepare mock test papers" : `${KIND_LABELS[form.kind]}: ${batch.name}`}
                />
              </Field>
              <Field label="Hours" hint="Estimate per task">
                <input type="number" min={0} max={24} step="0.5" className={inputCls} value={form.hours} onChange={(e) => set({ hours: e.target.value })} />
              </Field>
              <Field label="Notes" hint="Optional">
                <input className={inputCls} value={form.notes} maxLength={500} onChange={(e) => set({ notes: e.target.value })} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {isDuty
                  ? "One task, from the start date to the due date."
                  : `One task for each class day${days.length ? ` (${days.join(", ")})` : ""} in these dates. Holidays and days already sent are skipped.`}
              </p>
              <button className={btnPrimary} onClick={submit} disabled={create.isPending || !form.fromDay || !form.toDay}>
                <FiSend /> {create.isPending ? "Sending…" : "Send to Tasks"}
              </button>
            </div>
            {clashes.length > 0 && (
              <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2" data-testid="class-clashes">
                The faculty also has {[...new Set(clashes.flatMap((c) => c.with))].join(", ")} on {clashes.map((c) => fmtDay(c.day)).join(", ")}. If it is the same
                class, remove both tasks and send one with the batches combined, so the time and points count once.
              </p>
            )}
          </section>
        )}

        <section>
          <p className="text-xs font-bold text-slate-700 mb-2">In Tasks ({tasks.length})</p>
          {isLoading ? (
            <Spinner />
          ) : isError ? (
            <ErrorState error={error} onRetry={refetch} />
          ) : !tasks.length ? (
            <EmptyState icon={FiBriefcase} title="Nothing sent yet" text="Classes and duties sent from here show on the faculty's task board and calendar." />
          ) : (
            <ul className="divide-y divide-slate-50 rounded-xl border border-slate-100">
              {tasks.map((t) => (
                <li key={t._id} className="px-3.5 py-2.5" data-testid="faculty-task">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">{t.title}</p>
                    <p className="text-xs text-slate-400">
                      {fmtDay(t.day)} · {KIND_LABELS[t.kind] || t.kind} · {t.assignees.map((a) => a.name).join(", ") || "Nobody assigned"}
                      {t.originalDay && t.originalDay !== t.day ? ` · moved from ${fmtDay(t.originalDay)}` : ""}
                    </p>
                    {t.combinedWith?.length > 0 && <p className="text-xs text-blue-700">Combined with {t.combinedWith.map((b) => b.name).join(", ")}</p>}
                    {t.attendanceMarked && t.day <= data.today && t.attendanceWaiting?.length > 0 && (
                      <p className="text-xs text-amber-700">
                        Attendance not marked for {t.attendanceWaiting.join(", ")}
                        {t.pointsHeld ? ": points wait for it" : ""}
                      </p>
                    )}
                    {t.kind !== "duty" && t.day <= data.today && !t.attendanceMarked && (
                      <p className="text-xs text-amber-700">Attendance not marked{t.pointsHeld ? ": points wait for it" : ""}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {t.kind !== "duty" && (
                      <button
                        className={`px-2.5 h-8 rounded-lg text-xs font-semibold ${t.lesson?.recordedAt ? "text-emerald-700 bg-emerald-50" : "text-slate-600 bg-slate-100"}`}
                        onClick={() => setOpenLesson(openLesson === t._id ? null : t._id)}
                        aria-expanded={openLesson === t._id}
                      >
                        {t.lesson?.recordedAt ? "Taught ✓" : "Lesson"}
                      </button>
                    )}
                    <StatusBadge status={t.status} map={TASK_STATUS} />
                    {canManage && t.status === "todo" && (
                      <button
                        className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                        onClick={() => (t.combinedWith?.length ? setRemoving(t) : remove.mutate(t._id))}
                        disabled={remove.isPending}
                        aria-label={`Remove ${t.title}`}
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                </div>
                {openLesson === t._id && (
                  <LessonForm
                    task={t}
                    batchId={batch._id}
                    module={modules.find((m) => m._id === t.module)}
                    today={data.today}
                    canEdit={canManage || canRecord || t.assignees.some((a) => a._id === user?._id)}
                    onExtra={
                      canManage
                        ? () => {
                            setExtraFor(t);
                            setMode("move");
                          }
                        : undefined
                    }
                  />
                )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <ConfirmModal
        isOpen={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title="Remove combined class?"
        message={`This is one class with ${removing?.combinedWith.map((b) => b.name).join(", ")}. It is removed for every batch.`}
        confirmLabel="Remove"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutate(removing._id, { onSuccess: () => setRemoving(null) })}
      />
    </Drawer>
  );
};

export default FacultyWorkDrawer;
