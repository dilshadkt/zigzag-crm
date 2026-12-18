import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiAward, FiEdit3, FiPlus, FiSliders, FiTrash2 } from "react-icons/fi";
import Modal from "../../../components/shared/modal";
import {
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SegmentedTabs,
  Spinner,
  StatusBadge,
  Table,
  btnGhost,
  btnPrimary,
  btnSmall,
  inputCls,
  selectCls,
} from "../../accounts/components/ui";
import { useCourses, useExams, useGradeScale, useSaveGradeScale } from "../hooks/useAcademy";
import { useAcademy } from "../context";
import ExamDrawer from "../components/ExamDrawer";
import { EXAM_STATUS, EXAM_TYPES, fmtDuration, fmtExamTime } from "../utils";

/** The grade bands used for every exam (percentage → grade). */
const GradeScaleModal = ({ isOpen, onClose }) => {
  const { data } = useGradeScale();
  const save = useSaveGradeScale();
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (isOpen && data) setRows(data.gradeScale.map((r) => ({ ...r })));
  }, [isOpen, data]);

  const set = (i, key, value) => setRows((list) => list.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const submit = () =>
    save.mutate(
      rows.map((r) => ({ grade: r.grade.trim(), min: Number(r.min) })),
      { onSuccess: onClose }
    );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Grade scale">
      <div className="pt-4 space-y-3">
        <p className="text-sm text-slate-500">
          Grades are given from the percentage. Faculty can still pick a different grade for a student. Pass or fail always follows each exam&apos;s pass mark.
        </p>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={`${inputCls} !w-24`} value={r.grade} maxLength={5} onChange={(e) => set(i, "grade", e.target.value)} aria-label="Grade" />
              <span className="text-xs text-slate-500">from</span>
              <input type="number" min={0} max={100} className={`${inputCls} !w-24`} value={r.min} onChange={(e) => set(i, "min", e.target.value)} aria-label="Minimum %" />
              <span className="text-xs text-slate-500">%</span>
              <button className="text-slate-300 hover:text-red-500 ml-auto" onClick={() => setRows((list) => list.filter((_, j) => j !== i))} aria-label="Remove grade">
                <FiTrash2 />
              </button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 justify-between pt-2">
          <div className="flex gap-2">
            <button className={btnGhost} onClick={() => setRows((list) => [...list, { grade: "", min: "" }])} disabled={rows.length >= 12}>
              <FiPlus /> Grade
            </button>
            <button className={btnGhost} onClick={() => setRows(data.defaultScale.map((r) => ({ ...r })))}>
              Reset
            </button>
          </div>
          <div className="flex gap-2">
            <button className={btnGhost} onClick={onClose}>
              Cancel
            </button>
            <button className={btnPrimary} onClick={submit} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

const Exams = () => {
  const navigate = useNavigate();
  const { permissions: p } = useAcademy();
  const [params] = useSearchParams();
  const facultyOnly = p.enterMarks && !p.manageExams;
  const [filters, setFilters] = useState(() => ({
    batch: "",
    type: "",
    status: ["scheduled", "published"].includes(params.get("status")) ? params.get("status") : "",
    mine: facultyOnly ? "1" : "",
  }));
  const { data: courseData } = useCourses();
  const { data, isLoading, isError, error, refetch } = useExams(filters);
  const [drawer, setDrawer] = useState(false);
  const [grades, setGrades] = useState(false);

  const batches = useMemo(
    () => (courseData?.courses || []).flatMap((c) => c.batches.map((b) => ({ ...b, courseName: c.name }))),
    [courseData]
  );
  // a new exam starts in the batch being filtered
  const drawerDefaults = useMemo(() => {
    const b = batches.find((x) => x._id === filters.batch);
    return b ? { course: String(b.course), batch: b._id } : undefined;
  }, [batches, filters.batch]);
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const exams = data?.exams || [];

  return (
    <div>
      <PageHeader
        title="Exams"
        subtitle="Module tests, practicals and final exams. Evaluators enter marks, a coordinator publishes the results to the student portal."
        actions={
          p.manageExams && (
            <div className="flex gap-2">
              <button className={btnGhost} onClick={() => setGrades(true)}>
                <FiSliders /> Grades
              </button>
              <button className={btnPrimary} onClick={() => setDrawer(true)}>
                <FiPlus /> New exam
              </button>
            </div>
          )
        }
      />
      <Card padded={false}>
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
          {p.enterMarks && (
            <SegmentedTabs
              value={filters.mine}
              onChange={(mine) => setFilters((f) => ({ ...f, mine }))}
              tabs={[
                { value: "1", label: "I evaluate" },
                { value: "", label: "All exams" },
              ]}
            />
          )}
          <select className={`${selectCls} !w-auto min-w-[200px]`} value={filters.batch} onChange={set("batch")} aria-label="Batch">
            <option value="">All batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.courseName} · {b.name}
              </option>
            ))}
          </select>
          <select className={`${selectCls} !w-auto`} value={filters.type} onChange={set("type")} aria-label="Type">
            <option value="">All types</option>
            {Object.entries(EXAM_TYPES).map(([k, t]) => (
              <option key={k} value={k}>
                {t.short}
              </option>
            ))}
          </select>
          <select className={`${selectCls} !w-auto`} value={filters.status} onChange={set("status")} aria-label="Status">
            <option value="">Any status</option>
            <option value="scheduled">Not published</option>
            <option value="published">Published</option>
          </select>
        </div>
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <Table
            rows={exams}
            onRowClick={(e) => navigate(`/academy/exams/${e._id}`)}
            empty={
              <EmptyState
                icon={FiEdit3}
                title={filters.mine ? "No exams for you to evaluate" : "No exams yet"}
                text={p.manageExams ? "Schedule a module test, practical or final exam for a batch." : undefined}
              />
            }
            columns={[
              {
                key: "title",
                title: "Exam",
                render: (e) => (
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-700 flex items-center gap-1.5 flex-wrap">
                      {e.title}
                      {e.isFinal && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase text-violet-700 bg-violet-50 rounded px-1.5 py-0.5">
                          <FiAward className="w-3 h-3" /> Final
                        </span>
                      )}
                      {e.attempt > 1 && <span className="text-[10px] font-bold uppercase text-blue-700 bg-blue-50 rounded px-1.5 py-0.5">Re-exam {e.attempt - 1}</span>}
                    </p>
                    <p className="text-xs text-slate-400">
                      {e.course?.name} · {e.batch?.name}
                      {e.moduleTitle ? ` · ${e.moduleTitle}` : ""}
                    </p>
                  </div>
                ),
              },
              {
                key: "type",
                title: "Type",
                className: "hidden md:table-cell",
                render: (e) => (
                  <div className="text-xs">
                    <p className="text-slate-700">{EXAM_TYPES[e.type]?.short}</p>
                    <p className="text-slate-400">{e.type === "online" ? `${e.questionCount} questions` : fmtDuration(e.durationMinutes)}</p>
                  </div>
                ),
              },
              { key: "when", title: "Date", render: (e) => <span className="text-xs text-slate-600 whitespace-nowrap">{fmtExamTime(e.startsAt)}</span> },
              {
                key: "marks",
                title: "Marked",
                render: (e) => (
                  <div className="text-xs">
                    <span className="font-semibold text-slate-700">
                      {e.entered}/{e.roster}
                    </span>
                    {e.toMark > 0 && <span className="ml-2 text-amber-600 font-semibold">{e.toMark} to mark</span>}
                    {e.status === "published" && <p className="text-slate-400">{e.passed} passed</p>}
                  </div>
                ),
              },
              { key: "evaluator", title: "Evaluator", className: "hidden lg:table-cell", render: (e) => <span className="text-xs text-slate-600">{e.evaluator?.name || "—"}</span> },
              { key: "status", title: "Results", render: (e) => <StatusBadge status={e.status} map={EXAM_STATUS} /> },
              {
                key: "go",
                title: "",
                align: "right",
                render: (e) =>
                  e.canEnterMarks &&
                  e.status !== "published" && (
                    <button className={btnSmall} onClick={(ev) => (ev.stopPropagation(), navigate(`/academy/exams/${e._id}`))}>
                      Enter marks
                    </button>
                  ),
              },
            ]}
          />
        )}
      </Card>
      <ExamDrawer isOpen={drawer} onClose={() => setDrawer(false)} defaults={drawerDefaults} onSaved={(id) => id && navigate(`/academy/exams/${id}`)} />
      <GradeScaleModal isOpen={grades} onClose={() => setGrades(false)} />
    </div>
  );
};

export default Exams;
