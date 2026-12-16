import React, { useState } from "react";
import { FiBriefcase, FiSend, FiTrash2 } from "react-icons/fi";
import { Drawer, EmptyState, ErrorState, Field, SegmentedTabs, Spinner, StatusBadge, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useCreateFacultyWork, useDeleteFacultyWork, useFacultyWork, useTrainers } from "../hooks/useAcademy";
import { CLASS_DAYS, fmtDay, todayKey } from "../utils";

const KIND_LABELS = { class: "Class", practical: "Practical session", duty: "Academic duty" };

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

const emptyForm = () => ({ kind: "class", module: "", faculty: "", fromDay: todayKey(), toDay: todayKey(), hours: "", title: "", notes: "" });

/**
 * A batch's classes, practicals and duties in the main Tasks module: the
 * faculty sees them on their board and calendar, and they count in their
 * performance like any other task.
 */
const FacultyWorkDrawer = ({ batch, course, canManage, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useFacultyWork(batch?._id);
  const { data: trainerData } = useTrainers();
  const create = useCreateFacultyWork();
  const remove = useDeleteFacultyWork();
  const [form, setForm] = useState(emptyForm);
  if (!batch) return null;

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const modules = course?.syllabus || [];
  const days = (batch.classDays || []).map((d) => CLASS_DAYS.find(([k]) => k === d)?.[1]).filter(Boolean);
  const isDuty = form.kind === "duty";
  const tasks = data?.tasks || [];

  const submit = () =>
    create.mutate(
      {
        batchId: batch._id,
        kind: form.kind,
        module: form.module || undefined,
        faculty: form.faculty || undefined,
        fromDay: form.fromDay,
        toDay: form.toDay,
        hours: form.hours === "" ? undefined : Number(form.hours),
        title: form.title || undefined,
        notes: form.notes || undefined,
      },
      { onSuccess: () => set({ title: "", notes: "" }) }
    );

  return (
    <Drawer isOpen onClose={onClose} title="Faculty tasks" subtitle={`${course?.name || ""} · ${batch.name}`} width="max-w-2xl">
      <div className="space-y-5">
        {canManage && (
          <section className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-800">Send to Tasks</p>
              <SegmentedTabs
                value={form.kind}
                onChange={(kind) => set({ kind })}
                tabs={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Module" hint="Optional">
                <select className={selectCls} value={form.module} onChange={(e) => set({ module: e.target.value })}>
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
                <li key={t._id} className="flex items-center justify-between gap-3 px-3.5 py-2.5" data-testid="faculty-task">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">{t.title}</p>
                    <p className="text-xs text-slate-400">
                      {fmtDay(t.day)} · {KIND_LABELS[t.kind] || t.kind} · {t.assignees.map((a) => a.name).join(", ") || "Nobody assigned"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={t.status} map={TASK_STATUS} />
                    {canManage && t.status === "todo" && (
                      <button
                        className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                        onClick={() => remove.mutate(t._id)}
                        disabled={remove.isPending}
                        aria-label={`Remove ${t.title}`}
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  );
};

export default FacultyWorkDrawer;
