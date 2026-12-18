import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiAward, FiCheck, FiEdit2, FiEye, FiPrinter, FiRepeat, FiSend, FiTrash2, FiX } from "react-icons/fi";
import Modal from "../../../components/shared/modal";
import {
  Card,
  ConfirmModal,
  Drawer,
  ErrorState,
  Field,
  PageHeader,
  Spinner,
  StatusBadge,
  btnGhost,
  btnPrimary,
  btnSmall,
  inputCls,
  selectCls,
} from "../../accounts/components/ui";
import {
  useCreateReexam,
  useDeleteExam,
  useExam,
  usePublishExam,
  useReexamOptions,
  useSaveExamResults,
  useUnpublishExam,
} from "../hooks/useAcademy";
import { useAcademy } from "../context";
import ExamDrawer from "../components/ExamDrawer";
import { printScorecards } from "../scorecard";
import {
  EXAM_CHAIN,
  EXAM_RESULT,
  EXAM_STATUS,
  EXAM_TYPES,
  errorMessage,
  fmtDateTime,
  fmtDuration,
  fmtExamTime,
  fmtMarks,
  fromLocalInput,
} from "../utils";

const sidOf = (row) => row.student._id;
const round2 = (n) => Math.round(n * 100) / 100;

const gradeFor = (percent, scale) => {
  if (percent === null || percent === undefined) return "";
  return [...scale].sort((a, b) => b.min - a.min).find((g) => percent + 1e-9 >= g.min)?.grade || "";
};

/** What the marks grid shows before saving: same rules as the API. */
const preview = ({ attendance, marks }, exam) => {
  if (attendance === "absent") return { percent: null, result: "absent" };
  if (attendance !== "present" || marks === "" || marks === null || marks === undefined) return { percent: null, result: null };
  const n = Number(marks);
  if (!Number.isFinite(n) || n < 0 || n > exam.totalMarks) return { percent: null, result: null, invalid: true };
  const percent = round2((n / exam.totalMarks) * 100);
  return { percent, result: percent + 1e-9 >= exam.passPercent ? "pass" : "fail" };
};

const baseOf = (row) => ({
  attendance: row.result?.attendance || "",
  marks: row.result?.marks ?? "",
  grade: row.result?.gradeManual ? row.result.grade : "",
  remarks: row.result?.remarks || "",
});

/** A student's online answers, with marks for each short answer. */
const AnswerReview = ({ exam, row, canEdit, onClose }) => {
  const save = useSaveExamResults();
  const online = row?.result?.online;
  const [awards, setAwards] = useState({});

  useEffect(() => {
    if (!online) return;
    setAwards(Object.fromEntries((online.answers || []).map((a) => [a.question, a.awarded ?? ""])));
  }, [online]);

  if (!row) return null;
  const answerOf = new Map((online?.answers || []).map((a) => [a.question, a]));
  const shortIds = exam.questions.filter((q) => q.kind === "short").map((q) => q._id);
  const submit = () =>
    save.mutate(
      {
        id: exam._id,
        rows: [{ student: sidOf(row), attendance: "present", awards: Object.fromEntries(shortIds.map((id) => [id, awards[id] === "" ? null : awards[id]])) }],
      },
      { onSuccess: onClose }
    );
  const pending = shortIds.filter((id) => String(answerOf.get(id)?.text || "").trim() && (awards[id] === "" || awards[id] === null || awards[id] === undefined)).length;

  return (
    <Drawer
      isOpen
      onClose={onClose}
      width="max-w-2xl"
      title={`${row.student.name}'s answers`}
      subtitle={`Submitted ${fmtDateTime(online?.submittedAt)} · automatic marks ${online?.autoMarks ?? 0}`}
      footer={
        canEdit ? (
          <>
            {pending > 0 && <span className="text-xs text-amber-600 mr-auto">{pending} short answer{pending === 1 ? "" : "s"} to mark</span>}
            <button className={btnGhost} onClick={onClose}>
              Cancel
            </button>
            <button className={btnPrimary} onClick={submit} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save marks"}
            </button>
          </>
        ) : null
      }
    >
      <ol className="space-y-3">
        {exam.questions.map((q, i) => {
          const a = answerOf.get(q._id);
          return (
            <li key={q._id} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-800 whitespace-pre-wrap">
                  {i + 1}. {q.text}
                </p>
                <span className="text-xs text-slate-400 shrink-0">{q.marks} marks</span>
              </div>
              {q.kind === "mcq" ? (
                <ul className="mt-2 space-y-1">
                  {q.options.map((o, k) => {
                    const chosen = a?.choice === k;
                    const right = q.correct === k;
                    return (
                      <li
                        key={k}
                        className={`text-sm rounded-lg px-2.5 py-1.5 flex items-center gap-2 ${
                          right ? "bg-emerald-50 text-emerald-800" : chosen ? "bg-red-50 text-red-700" : "text-slate-600"
                        }`}
                      >
                        {right ? <FiCheck className="shrink-0" /> : chosen ? <FiX className="shrink-0" /> : <span className="w-[14px]" />}
                        {o}
                        {chosen && <span className="ml-auto text-[10px] font-bold uppercase">their answer</span>}
                      </li>
                    );
                  })}
                  {(a?.choice === null || a?.choice === undefined) && <li className="text-xs text-slate-400 px-2.5">Not answered</li>}
                  <li className="text-xs text-slate-500 px-2.5">Marks: {a?.awarded ?? 0}</li>
                </ul>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className={`text-sm rounded-lg p-2.5 whitespace-pre-wrap ${a?.text?.trim() ? "bg-slate-50 text-slate-700" : "text-slate-400"}`}>
                    {a?.text?.trim() || "Not answered (0 marks)"}
                  </p>
                  {a?.text?.trim() && (
                    <label className="flex items-center gap-2 text-xs text-slate-600">
                      Marks
                      <input
                        type="number"
                        min={0}
                        max={q.marks}
                        step="0.5"
                        className={`${inputCls} !w-20 !py-1.5`}
                        value={awards[q._id] ?? ""}
                        disabled={!canEdit}
                        onChange={(e) => setAwards((x) => ({ ...x, [q._id]: e.target.value }))}
                        aria-label={`Marks for question ${i + 1}`}
                      />
                      <span className="text-slate-400">of {q.marks}</span>
                    </label>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Drawer>
  );
};

/** Schedules the next attempt for students who failed or were absent. */
const ReexamModal = ({ exam, isOpen, onClose }) => {
  const navigate = useNavigate();
  const { data, isLoading } = useReexamOptions(exam._id, isOpen);
  const create = useCreateReexam();
  const [picked, setPicked] = useState([]);
  const [form, setForm] = useState({ startsAt: "", endsAt: "", durationMinutes: exam.durationMinutes || 0, title: "" });
  const candidates = useMemo(() => data?.candidates || [], [data]);

  useEffect(() => {
    if (isOpen) setPicked(candidates.map((c) => c.student._id));
  }, [isOpen, candidates]);
  useEffect(() => {
    if (isOpen) setForm({ startsAt: "", endsAt: "", durationMinutes: exam.durationMinutes || 0, title: "" });
  }, [isOpen, exam.durationMinutes]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggle = (id) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const submit = () =>
    create.mutate(
      {
        id: exam._id,
        students: picked,
        startsAt: fromLocalInput(form.startsAt),
        endsAt: exam.type === "online" ? fromLocalInput(form.endsAt) : undefined,
        durationMinutes: Number(form.durationMinutes) || 0,
        title: form.title.trim() || undefined,
      },
      {
        onSuccess: (res) => {
          onClose();
          navigate(`/academy/exams/${res.exam._id}`);
        },
      }
    );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Schedule a re-exam">
      <div className="pt-4 space-y-3">
        <p className="text-sm text-slate-500">
          For students who failed or were absent. Earlier attempts stay in their history. Settings{exam.type === "online" ? " and questions" : ""} are copied and can be edited afterwards.
        </p>
        {isLoading ? (
          <Spinner />
        ) : candidates.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-4">Nobody needs a re-exam.</p>
        ) : (
          <>
            <ul className="max-h-56 overflow-y-auto divide-y divide-slate-50 border border-slate-100 rounded-xl">
              {candidates.map((c) => (
                <li key={c.student._id}>
                  <label className="flex items-center gap-3 px-3 py-2 cursor-pointer text-sm">
                    <input type="checkbox" className="accent-[#3F8CFF]" checked={picked.includes(c.student._id)} onChange={() => toggle(c.student._id)} />
                    <span className="font-medium text-slate-700">{c.student.name}</span>
                    <span className="text-xs text-slate-400">{c.student.studentId}</span>
                    <span className="ml-auto">
                      <StatusBadge status={c.lastResult} map={EXAM_RESULT} />
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={exam.type === "online" ? "Opens at" : "Date and time"} required>
                <input type="datetime-local" className={inputCls} value={form.startsAt} onChange={set("startsAt")} />
              </Field>
              <Field label="Duration (minutes)">
                <input type="number" min={0} className={inputCls} value={form.durationMinutes} onChange={set("durationMinutes")} />
              </Field>
              {exam.type === "online" && (
                <Field label="Closes at" hint="Empty = opening time + duration">
                  <input type="datetime-local" className={inputCls} value={form.endsAt} min={form.startsAt} onChange={set("endsAt")} />
                </Field>
              )}
              <Field label="Title" hint="Empty = same title with (re-exam n)">
                <input className={inputCls} value={form.title} onChange={set("title")} />
              </Field>
            </div>
          </>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button className={btnPrimary} onClick={submit} disabled={!picked.length || !form.startsAt || create.isPending}>
            {create.isPending ? "Scheduling…" : `Schedule for ${picked.length}`}
          </button>
        </div>
      </div>
    </Modal>
  );
};

const AttendanceToggle = ({ value, onChange, disabled }) => (
  <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-xs font-semibold">
    {[
      ["present", "Present", "bg-emerald-500 text-white"],
      ["absent", "Absent", "bg-slate-500 text-white"],
    ].map(([key, label, on]) => (
      <button
        key={key}
        type="button"
        disabled={disabled}
        onClick={() => onChange(value === key ? "" : key)}
        className={`px-2.5 h-8 transition-colors disabled:opacity-60 ${value === key ? on : "bg-white text-slate-500 hover:bg-slate-50"}`}
        aria-pressed={value === key}
      >
        {label}
      </button>
    ))}
  </div>
);

const ExamDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { meta } = useAcademy();
  const { data, isLoading, isError, error, refetch } = useExam(id);
  const save = useSaveExamResults();
  const publish = usePublishExam();
  const unpublish = useUnpublishExam();
  const del = useDeleteExam();
  const [draft, setDraft] = useState({});
  const [review, setReview] = useState(null);
  const [editing, setEditing] = useState(false);
  const [reexam, setReexam] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => setDraft({}), [id]);

  const rows = useMemo(() => data?.rows || [], [data]);
  const dirtyIds = useMemo(
    () =>
      Object.keys(draft).filter((sid) => {
        const row = rows.find((r) => sidOf(r) === sid);
        if (!row) return false;
        const base = baseOf(row);
        return Object.entries(draft[sid]).some(([k, v]) => String(v ?? "") !== String(base[k] ?? ""));
      }),
    [draft, rows]
  );

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;

  const { exam, chain, can, gradeScale } = data;
  const online = exam.type === "online";
  const published = exam.status === "published";
  const editable = can.enterMarks;
  const value = (row, key) => (draft[sidOf(row)]?.[key] !== undefined ? draft[sidOf(row)][key] : baseOf(row)[key]);
  const setValue = (row, key, v) => setDraft((d) => ({ ...d, [sidOf(row)]: { ...d[sidOf(row)], [key]: v } }));
  const tookTest = (row) => Boolean(row.result?.online);

  const saveMarks = () => {
    const payload = dirtyIds.map((sid) => {
      const row = rows.find((r) => sidOf(r) === sid);
      const out = { student: sid, attendance: value(row, "attendance"), grade: value(row, "grade"), remarks: value(row, "remarks") };
      if (!tookTest(row)) out.marks = value(row, "attendance") === "present" ? value(row, "marks") : null;
      return out;
    });
    save.mutate({ id: exam._id, rows: payload }, { onSuccess: () => setDraft({}) });
  };

  const markAllPresent = () =>
    setDraft((d) => {
      const next = { ...d };
      rows.forEach((r) => {
        if (!tookTest(r) && !value(r, "attendance")) next[sidOf(r)] = { ...next[sidOf(r)], attendance: "present" };
      });
      return next;
    });

  const doPublish = (markMissingAbsent = false) =>
    publish.mutate(
      { id: exam._id, markMissingAbsent },
      {
        onSuccess: () => setConfirm(null),
        onError: (err) => {
          // the API client rejects with the response body
          const res = err?.response?.data || err;
          if (res?.code === "missing") setConfirm({ kind: "missing", count: res.missing });
          else {
            setConfirm(null);
            toast.error(errorMessage(err));
          }
        },
      }
    );

  const counts = rows.reduce(
    (acc, r) => {
      const res = r.result?.result;
      if (res) acc[res] += 1;
      else acc.pending += 1;
      if (r.result?.online?.needsMarking) acc.toMark += 1;
      if (res === "pass" || res === "fail") acc.pcts.push(r.result.percent);
      return acc;
    },
    { pass: 0, fail: 0, absent: 0, pending: 0, toMark: 0, pcts: [] }
  );
  const average = counts.pcts.length ? round2(counts.pcts.reduce((a, b) => a + b, 0) / counts.pcts.length) : null;

  const print = () =>
    printScorecards({
      academyName: meta?.academyName || "Academy",
      title: exam.title,
      cards: rows
        .filter((r) => r.result)
        .map((r) => ({
          student: r.student,
          exam,
          result: r.result,
          history: r.history,
        })),
    }) || toast.error("Allow pop-ups to print");

  return (
    <div>
      <PageHeader
        onBack={() => navigate("/academy/exams")}
        title={exam.title}
        subtitle={`${exam.course?.name || ""} · ${exam.batch?.name || ""}${exam.moduleTitle ? ` · ${exam.moduleTitle}` : ""}`}
        badge={<StatusBadge status={exam.status} map={EXAM_STATUS} />}
        actions={
          <div className="flex flex-wrap gap-2 justify-end">
            {rows.some((r) => r.result) && (
              <button className={btnGhost} onClick={print}>
                <FiPrinter /> Scorecards
              </button>
            )}
            {can.edit && (
              <button className={btnGhost} onClick={() => setEditing(true)}>
                <FiEdit2 /> Edit
              </button>
            )}
            {can.delete && !rows.some((r) => r.result) && (
              <button className={btnGhost} onClick={() => setConfirm({ kind: "delete" })} aria-label="Delete exam">
                <FiTrash2 />
              </button>
            )}
            {can.publish && published && data.isLatestAttempt && rows.some((r) => r.chainStatus === "reexam_needed") && (
              <button className={btnGhost} onClick={() => setReexam(true)}>
                <FiRepeat /> Re-exam
              </button>
            )}
            {can.publish &&
              (published ? (
                <button className={btnGhost} onClick={() => setConfirm({ kind: "unpublish" })}>
                  Unpublish
                </button>
              ) : (
                <button className={btnPrimary} onClick={() => doPublish(false)} disabled={dirtyIds.length > 0 || publish.isPending} title={dirtyIds.length ? "Save the marks first" : ""}>
                  <FiSend /> {publish.isPending ? "Publishing…" : "Verify & publish"}
                </button>
              ))}
          </div>
        }
      />

      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          {chain.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-semibold mr-1">Attempts</span>
              {chain.map((c) => (
                <Link
                  key={c._id}
                  to={`/academy/exams/${c._id}`}
                  className={`px-2.5 h-7 inline-flex items-center rounded-lg border font-semibold ${
                    c._id === exam._id ? "border-[#3F8CFF] bg-blue-50 text-[#3F8CFF]" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {c.attempt === 1 ? "First exam" : `Re-exam ${c.attempt - 1}`}
                  {c.status === "published" && <FiCheck className="ml-1" />}
                </Link>
              ))}
            </div>
          )}

          {published && (
            <p className="text-xs text-emerald-800 bg-emerald-50 rounded-xl p-3">
              Published to the student portal{exam.verifiedByName ? ` by ${exam.verifiedByName}` : ""} on {fmtDateTime(exam.publishedAt)}. Unpublish to change marks.
            </p>
          )}
          {!published && !editable && (
            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
              {exam.evaluator?.name ? `${exam.evaluator.name} enters the marks for this exam.` : "Only the evaluator or an exam coordinator can enter marks."}
            </p>
          )}
          {online && exam.state !== "closed" && !published && (
            <p className="text-xs text-blue-800 bg-blue-50 rounded-xl p-3">
              {exam.state === "upcoming" ? "The test opens" : "The test is open now; students can start until"} {fmtExamTime(exam.state === "upcoming" ? exam.window.opensAt : exam.window.closesAt)}.
              Results can be published after it closes.
            </p>
          )}

          <Card padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Marks</h3>
                <p className="text-xs text-slate-500">
                  Out of {exam.totalMarks} · pass at {exam.passPercent}%
                  {online ? " · online answers are marked automatically, short answers by the evaluator" : ""}
                </p>
              </div>
              {editable && (
                <div className="flex gap-2">
                  <button className={btnSmall} onClick={markAllPresent}>
                    Mark everyone present
                  </button>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-3 py-2.5 font-semibold">Attendance</th>
                    <th className="px-3 py-2.5 font-semibold">Marks</th>
                    <th className="px-3 py-2.5 font-semibold">%</th>
                    <th className="px-3 py-2.5 font-semibold">Grade</th>
                    <th className="px-3 py-2.5 font-semibold min-w-[160px]">Remarks</th>
                    <th className="px-3 py-2.5 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center text-sm text-slate-400 py-10">
                        No students in this batch.
                      </td>
                    </tr>
                  )}
                  {rows.map((row) => {
                    const sid = sidOf(row);
                    const att = value(row, "attendance");
                    const took = tookTest(row);
                    const o = row.result?.online;
                    const p = took ? { percent: row.result.percent, result: row.result.result } : preview({ attendance: att, marks: value(row, "marks") }, exam);
                    const manualGrade = value(row, "grade");
                    const dirty = dirtyIds.includes(sid);
                    return (
                      <tr key={sid} className={`border-b border-slate-50 last:border-0 align-middle ${dirty ? "bg-amber-50/40" : ""}`} data-testid={`mark-row-${row.student.studentId}`}>
                        <td className="px-4 py-2.5">
                          <Link to={`/academy/students/${sid}`} className="font-semibold text-slate-700 hover:text-[#3F8CFF]">
                            {row.student.name}
                          </Link>
                          <p className="text-xs text-slate-400">
                            {row.student.studentId}
                            {row.enrollmentStatus === "dropped" && " · dropped"}
                          </p>
                          {row.history.length > 0 && (
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {row.history.map((h) => (
                                <span key={h.exam} className="mr-2">
                                  Attempt {h.attempt}: {EXAM_RESULT[h.result]?.label || "—"}
                                  {h.percent !== null && h.percent !== undefined ? ` (${Math.round(h.percent)}%)` : ""}
                                </span>
                              ))}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {took ? (
                            <span className="text-xs font-semibold text-slate-600">{o.submittedAt ? "Took the test" : "Taking the test…"}</span>
                          ) : (
                            <AttendanceToggle value={att} disabled={!editable} onChange={(v) => setValue(row, "attendance", v)} />
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {took ? (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-700">{o.submittedAt ? fmtMarks(row.result.marks, exam.totalMarks) : "—"}</span>
                              {o.needsMarking && <span className="text-[10px] font-bold uppercase text-amber-700 bg-amber-50 rounded px-1.5 py-0.5">to mark</span>}
                              {o.submittedAt && (
                                <button className={btnSmall} onClick={() => setReview(row)}>
                                  <FiEye /> Answers
                                </button>
                              )}
                            </div>
                          ) : att === "present" ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={exam.totalMarks}
                                step="0.5"
                                className={`${inputCls} !w-20 !py-1.5 ${p.invalid ? "!border-red-400" : ""}`}
                                value={value(row, "marks")}
                                disabled={!editable}
                                onChange={(e) => setValue(row, "marks", e.target.value)}
                                aria-label={`Marks for ${row.student.name}`}
                              />
                              <span className="text-xs text-slate-400">/ {exam.totalMarks}</span>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{p.percent === null || p.percent === undefined ? "—" : `${p.percent}%`}</td>
                        <td className="px-3 py-2.5">
                          {p.percent === null || p.percent === undefined ? (
                            <span className="text-slate-300">—</span>
                          ) : (
                            <select
                              className={`${selectCls} !w-auto !py-1.5 !text-xs`}
                              value={manualGrade}
                              disabled={!editable}
                              onChange={(e) => setValue(row, "grade", e.target.value)}
                              aria-label={`Grade for ${row.student.name}`}
                            >
                              <option value="">{gradeFor(p.percent, gradeScale)} (auto)</option>
                              {gradeScale.map((g) => (
                                <option key={g.grade} value={g.grade}>
                                  {g.grade}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            className={`${inputCls} !py-1.5 !text-xs`}
                            value={value(row, "remarks")}
                            disabled={!editable || !att}
                            maxLength={500}
                            placeholder={att ? "Optional" : ""}
                            onChange={(e) => setValue(row, "remarks", e.target.value)}
                            aria-label={`Remarks for ${row.student.name}`}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={p.result || "pending"} map={EXAM_RESULT} />
                            {(exam.attempt > 1 || row.history.length > 0 || published) && row.chainStatus !== "pending" && row.chainStatus !== "pass" && (
                              <StatusBadge status={row.chainStatus} map={EXAM_CHAIN} />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {editable && (
              <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-100 sticky bottom-0 bg-white rounded-b-2xl">
                {dirtyIds.length > 0 && (
                  <>
                    <span className="text-xs text-amber-700 mr-auto">
                      {dirtyIds.length} unsaved change{dirtyIds.length === 1 ? "" : "s"}
                    </span>
                    <button className={btnGhost} onClick={() => setDraft({})}>
                      Discard
                    </button>
                  </>
                )}
                <button className={btnPrimary} onClick={saveMarks} disabled={!dirtyIds.length || save.isPending}>
                  {save.isPending ? "Saving…" : "Save marks"}
                </button>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Details">
            <dl className="text-sm space-y-2">
              {[
                ["Type", EXAM_TYPES[exam.type]?.label],
                [online ? "Opens" : "Date", fmtExamTime(exam.startsAt)],
                online ? ["Closes", fmtExamTime(exam.window?.closesAt)] : null,
                exam.durationMinutes ? ["Duration", fmtDuration(exam.durationMinutes)] : null,
                ["Total marks", exam.totalMarks],
                ["Pass mark", `${exam.passPercent}% (${round2((exam.totalMarks * exam.passPercent) / 100)} marks)`],
                online ? ["Questions", `${exam.questions.length}${exam.shuffle ? " · shuffled" : ""}`] : null,
                ["Evaluator", exam.evaluator?.name || "—"],
                ["Attempt", exam.attempt === 1 ? "First exam" : `Re-exam ${exam.attempt - 1}`],
              ]
                .filter(Boolean)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="text-slate-800 font-medium text-right">{v}</dd>
                  </div>
                ))}
            </dl>
            {exam.isFinal && (
              <p className="mt-3 text-xs text-violet-800 bg-violet-50 rounded-lg p-2.5 flex gap-2">
                <FiAward className="shrink-0 mt-0.5" />
                {exam.course?.finalExamRequired
                  ? "Final exam: a published pass makes the student eligible for their certificate."
                  : "Final exam. This course doesn't require it for certificates (change in Courses & Batches)."}
              </p>
            )}
            {exam.instructions && <p className="mt-3 text-xs text-slate-600 whitespace-pre-wrap border-t border-slate-100 pt-3">{exam.instructions}</p>}
          </Card>
          <Card title="Summary">
            <div className="grid grid-cols-2 gap-3 text-center">
              {[
                ["Passed", counts.pass, "text-emerald-600"],
                ["Failed", counts.fail, "text-red-600"],
                ["Absent", counts.absent, "text-slate-600"],
                ["No marks", counts.pending, "text-amber-600"],
              ].map(([label, n, cls]) => (
                <div key={label} className="rounded-xl bg-slate-50 py-2.5">
                  <p className={`text-lg font-bold ${cls}`}>{n}</p>
                  <p className="text-[11px] text-slate-500">{label}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-3">
              Average {average === null ? "—" : `${average}%`}
              {counts.toMark > 0 && <span className="text-amber-600 font-semibold"> · {counts.toMark} online answer sheet{counts.toMark === 1 ? "" : "s"} to mark</span>}
            </p>
          </Card>
        </div>
      </div>

      {review && <AnswerReview exam={exam} row={rows.find((r) => sidOf(r) === sidOf(review))} canEdit={editable} onClose={() => setReview(null)} />}
      <ExamDrawer
        isOpen={editing}
        onClose={() => setEditing(false)}
        exam={exam}
        locked={rows.some((r) => r.result?.online)}
        fixed={rows.some((r) => r.result) || exam.attempt > 1}
      />
      <ReexamModal exam={exam} isOpen={reexam} onClose={() => setReexam(false)} />
      <ConfirmModal
        isOpen={confirm?.kind === "missing"}
        onClose={() => setConfirm(null)}
        title="Publish results?"
        message={`${confirm?.count} student${confirm?.count === 1 ? " has" : "s have"} no result and will be marked absent. Everyone else's marks go to the student portal.`}
        confirmLabel="Mark absent and publish"
        busy={publish.isPending}
        onConfirm={() => doPublish(true)}
      />
      <ConfirmModal
        isOpen={confirm?.kind === "unpublish"}
        onClose={() => setConfirm(null)}
        title="Unpublish results?"
        message="Students will no longer see these results, and certificates that depend on this exam can't be issued until it is published again."
        confirmLabel="Unpublish"
        busy={unpublish.isPending}
        onConfirm={() => unpublish.mutate(exam._id, { onSuccess: () => setConfirm(null) })}
      />
      <ConfirmModal
        isOpen={confirm?.kind === "delete"}
        onClose={() => setConfirm(null)}
        danger
        title="Delete exam?"
        message={`"${exam.title}" will be deleted.`}
        confirmLabel="Delete"
        busy={del.isPending}
        onConfirm={() => del.mutate(exam._id, { onSuccess: () => navigate("/academy/exams") })}
      />
    </div>
  );
};

export default ExamDetail;
