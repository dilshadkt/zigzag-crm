import React, { useEffect, useMemo, useState } from "react";
import { Drawer, Field, btnGhost, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useCourses, useCreateExam, useTrainers, useUpdateExam } from "../hooks/useAcademy";
import { EXAM_TYPES, fromLocalInput, toLocalInput } from "../utils";
import QuestionBuilder from "./QuestionBuilder";
import { questionProblem, questionsTotal } from "./questions";

const blank = (defaults = {}) => ({
  course: "",
  batch: "",
  module: "",
  title: "",
  type: "written",
  isFinal: false,
  startsAt: "",
  durationMinutes: 60,
  endsAt: "",
  totalMarks: 100,
  passPercent: 70,
  evaluator: "",
  instructions: "",
  shuffle: false,
  questions: [],
  ...defaults,
});

const fromExam = (exam) =>
  blank({
    course: exam.course?._id || exam.course || "",
    batch: exam.batch?._id || exam.batch || "",
    module: exam.module || "",
    title: exam.title,
    type: exam.type,
    isFinal: Boolean(exam.isFinal),
    startsAt: toLocalInput(exam.startsAt),
    durationMinutes: exam.durationMinutes || 0,
    endsAt: exam.type === "online" ? toLocalInput(exam.endsAt) : "",
    totalMarks: exam.totalMarks,
    passPercent: exam.passPercent,
    evaluator: exam.evaluator?._id || exam.evaluator || "",
    instructions: exam.instructions || "",
    shuffle: Boolean(exam.shuffle),
    questions: (exam.questions || []).map((q) => ({ ...q, options: q.options || [] })),
  });

/**
 * Schedules an exam, or edits one. `locked`: students have started the
 * online test, so its type and questions stay as they are. `fixed`: marks
 * exist or it is a re-exam, so the course and batch can't change.
 */
const ExamDrawer = ({ isOpen, onClose, exam, defaults, locked = false, fixed = false, onSaved }) => {
  const [form, setForm] = useState(blank);
  const [tried, setTried] = useState(false);
  const { data: courseData } = useCourses();
  const { data: trainerData } = useTrainers();
  const create = useCreateExam();
  const update = useUpdateExam();
  const busy = create.isPending || update.isPending;

  useEffect(() => {
    if (!isOpen) return;
    setForm(exam ? fromExam(exam) : blank(defaults));
    setTried(false);
  }, [isOpen, exam, defaults]);

  const courses = courseData?.courses || [];
  const course = courses.find((c) => c._id === form.course);
  const batch = course?.batches?.find((b) => b._id === form.batch);
  const modules = course?.syllabus || [];
  const trainers = trainerData?.trainers || [];

  // who marks it when nobody is picked: the module's faculty, else the trainer
  const defaultEvaluator = useMemo(() => {
    if (!batch) return "";
    const mod = form.module && batch.moduleFacultyList?.find((m) => String(m.module) === String(form.module));
    return mod?.name || batch.trainerName || "";
  }, [batch, form.module]);

  const set = (key) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "course") {
        next.batch = "";
        next.module = "";
      }
      return next;
    });
  };

  const online = form.type === "online";
  const total = online ? questionsTotal(form.questions) : Number(form.totalMarks) || 0;

  const problem = (() => {
    if (!form.course) return "Choose the course";
    if (!form.batch) return "Choose the batch";
    if (!form.title.trim()) return "Give the exam a title";
    if (!form.startsAt) return "Choose the date and time";
    if (!(Number(form.passPercent) > 0 && Number(form.passPercent) <= 100)) return "Pass mark must be 1-100%";
    if (online) {
      if (!(Number(form.durationMinutes) > 0)) return "An online test needs a duration";
      if (form.endsAt && new Date(form.endsAt) < new Date(new Date(form.startsAt).getTime() + Number(form.durationMinutes) * 60000)) {
        return "The test must stay open for at least its duration";
      }
      if (!form.questions.length) return "Add at least one question";
      for (let i = 0; i < form.questions.length; i += 1) {
        const p = questionProblem(form.questions[i], i);
        if (p) return p;
      }
    } else if (!(Number(form.totalMarks) > 0)) return "Total marks must be more than 0";
    return "";
  })();

  const submit = () => {
    setTried(true);
    if (problem) return;
    const body = {
      course: form.course,
      batch: form.batch,
      module: form.module || null,
      title: form.title.trim(),
      type: form.type,
      isFinal: form.isFinal,
      startsAt: fromLocalInput(form.startsAt),
      durationMinutes: Number(form.durationMinutes) || 0,
      passPercent: Number(form.passPercent),
      evaluator: form.evaluator || null,
      instructions: form.instructions,
    };
    if (online) {
      body.endsAt = fromLocalInput(form.endsAt);
      body.shuffle = form.shuffle;
      if (!locked) {
        body.questions = form.questions.map((q) => ({
          _id: q._id,
          kind: q.kind,
          text: q.text,
          marks: Number(q.marks),
          options: q.kind === "mcq" ? q.options : [],
          correct: q.kind === "mcq" ? q.correct : null,
        }));
      }
    } else {
      body.totalMarks = Number(form.totalMarks);
    }
    const done = (data) => {
      onClose();
      onSaved?.(data?.exam?._id || exam?._id);
    };
    if (exam?._id) update.mutate({ id: exam._id, ...body }, { onSuccess: done });
    else create.mutate(body, { onSuccess: done });
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-2xl"
      title={exam?._id ? "Edit exam" : "Schedule an exam"}
      subtitle={exam?.attempt > 1 ? `Re-exam (attempt ${exam.attempt})` : "Module test, practical evaluation or final exam for one batch"}
      footer={
        <>
          {tried && problem && <span className="text-xs text-red-500 mr-auto">{problem}</span>}
          <button className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button className={btnPrimary} onClick={submit} disabled={busy}>
            {busy ? "Saving…" : exam?._id ? "Save exam" : "Schedule exam"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Course" required>
            <select className={selectCls} value={form.course} onChange={set("course")} disabled={fixed}>
              <option value="">Choose a course</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Batch" required>
            <select className={selectCls} value={form.batch} onChange={set("batch")} disabled={fixed || !course}>
              <option value="">{course ? "Choose a batch" : "Choose a course first"}</option>
              {(course?.batches || []).map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Module / topic" hint={modules.length ? "Leave as whole course for a final exam" : "This course has no syllabus modules"}>
          <select className={selectCls} value={form.module} onChange={set("module")} disabled={!course}>
            <option value="">Whole course</option>
            {modules.map((m) => (
              <option key={m._id} value={m._id}>
                {m.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title" required>
          <input className={inputCls} value={form.title} onChange={set("title")} placeholder="e.g. SEO module test" />
        </Field>

        <Field label="Exam type" group>
          <div className="grid sm:grid-cols-3 gap-2">
            {Object.entries(EXAM_TYPES).map(([key, t]) => (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => setForm((f) => ({ ...f, type: key }))}
                className={`text-left rounded-xl border p-3 transition-colors disabled:opacity-60 ${
                  form.type === key ? "border-[#3F8CFF] bg-blue-50/50" : "border-slate-200 hover:border-slate-300"
                }`}
                aria-pressed={form.type === key}
              >
                <p className="text-sm font-semibold text-slate-800">{t.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{t.desc}</p>
              </button>
            ))}
          </div>
        </Field>

        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={form.isFinal} onChange={set("isFinal")} className="accent-[#3F8CFF] mt-1" />
          <span>
            <span className="font-semibold">Final exam</span>
            <span className="block text-xs text-slate-500">
              When the course requires a final exam, a certificate can only be issued after a published pass here.
            </span>
          </span>
        </label>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={online ? "Opens at" : "Date and time"} required>
            <input type="datetime-local" className={inputCls} value={form.startsAt} onChange={set("startsAt")} />
          </Field>
          <Field label="Duration (minutes)" required={online} hint={online ? "Time each student gets once they start" : ""}>
            <input type="number" min={0} max={600} className={inputCls} value={form.durationMinutes} onChange={set("durationMinutes")} />
          </Field>
          {online && (
            <Field label="Closes at" hint="Students can start until this time. Empty = opening time + duration">
              <input type="datetime-local" className={inputCls} value={form.endsAt} min={form.startsAt} onChange={set("endsAt")} />
            </Field>
          )}
          <Field label="Total marks" required hint={online ? "Sum of the question marks" : ""}>
            <input
              type="number"
              min={0}
              className={inputCls}
              value={online ? total : form.totalMarks}
              disabled={online}
              onChange={set("totalMarks")}
            />
          </Field>
          <Field label="Pass mark (%)" required hint={total > 0 ? `${Math.ceil((total * Number(form.passPercent || 0)) / 100 * 100) / 100} of ${total} marks to pass` : ""}>
            <input type="number" min={1} max={100} className={inputCls} value={form.passPercent} onChange={set("passPercent")} />
          </Field>
          <Field label="Evaluator" hint="Faculty who enter the marks">
            <select className={selectCls} value={form.evaluator} onChange={set("evaluator")}>
              <option value="">{defaultEvaluator ? `Default: ${defaultEvaluator}` : "Default (batch faculty)"}</option>
              {trainers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Instructions for students">
          <textarea className={inputCls} rows={3} value={form.instructions} onChange={set("instructions")} placeholder="Syllabus covered, what to bring, rules…" />
        </Field>

        {online && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-800">Questions</h4>
                <p className="text-xs text-slate-500">
                  {form.questions.length} question{form.questions.length === 1 ? "" : "s"} · {total} marks
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={form.shuffle} onChange={set("shuffle")} className="accent-[#3F8CFF]" />
                Shuffle question order per student
              </label>
            </div>
            {locked && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded-lg p-2">Students have started this test, so its questions can&apos;t change.</p>
            )}
            <QuestionBuilder questions={form.questions} onChange={(questions) => setForm((f) => ({ ...f, questions }))} locked={locked} />
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default ExamDrawer;
