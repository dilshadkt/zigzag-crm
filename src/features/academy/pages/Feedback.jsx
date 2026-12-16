import React, { useMemo, useState } from "react";
import { FiMessageSquare, FiStar } from "react-icons/fi";
import { Card, Drawer, EmptyState, ErrorState, Field, PageHeader, Spinner, StatCard, Table, inputCls, selectCls } from "../../accounts/components/ui";
import { useCourses, useFeedbackList, useFeedbackSummary } from "../hooks/useAcademy";
import { fmtDateTime } from "../utils";

const LOW = 2.5;

/** "4.2" with a star, red when it is a low score. */
export const Score = ({ value, big = false }) =>
  value === null || value === undefined ? (
    <span className="text-slate-300">—</span>
  ) : (
    <span className={`inline-flex items-center gap-1 font-bold tabular-nums ${big ? "text-base" : "text-sm"} ${value <= LOW ? "text-red-600" : value >= 4 ? "text-emerald-600" : "text-slate-700"}`}>
      {Number(value).toFixed(1)}
      <FiStar className={`${big ? "w-4 h-4" : "w-3 h-3"} fill-current`} aria-hidden="true" />
    </span>
  );

/** Every answer one faculty member got, with the student's comment. */
const AnswersDrawer = ({ faculty, filters, criteria, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useFeedbackList({ ...filters, faculty: faculty?._id }, Boolean(faculty?._id));
  if (!faculty) return null;
  const rows = data?.feedback || [];
  return (
    <Drawer isOpen onClose={onClose} title={faculty.name} subtitle={`${rows.length} answer${rows.length === 1 ? "" : "s"}`} width="max-w-2xl">
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !rows.length ? (
        <EmptyState icon={FiMessageSquare} title="No answers" />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r._id} className="rounded-xl border border-slate-100 p-3.5" data-testid="feedback-answer">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-700">
                    {r.student?.name || "Removed student"} <span className="text-xs font-normal text-slate-400">{r.student?.studentId}</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    {[r.course?.name, r.batch?.name, r.moduleTitle].filter(Boolean).join(" · ")} · {fmtDateTime(r.updatedAt)}
                  </p>
                </div>
                <Score value={r.overall} big />
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 mt-2">
                {criteria.map((c) => (
                  <div key={c.key} className="flex justify-between gap-2 text-xs">
                    <dt className="text-slate-500">{c.label}</dt>
                    <dd className="font-semibold text-slate-700 tabular-nums">{r.ratings?.[c.key] ?? "—"}/5</dd>
                  </div>
                ))}
              </dl>
              {r.comment && <p className="text-sm text-slate-600 mt-2 whitespace-pre-line border-t border-slate-50 pt-2">“{r.comment}”</p>}
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
};

/** Faculty-wise feedback scores for management and the academic coordinator. */
const Feedback = () => {
  const { data: courseData } = useCourses();
  const [filters, setFilters] = useState({ course: "", batch: "", from: "", to: "" });
  const [open, setOpen] = useState(null);
  const { data, isLoading, isError, error, refetch } = useFeedbackSummary(filters);
  const courses = useMemo(() => courseData?.courses || [], [courseData]);
  const batches = useMemo(
    () => (filters.course ? courses.find((c) => c._id === filters.course)?.batches || [] : courses.flatMap((c) => c.batches.map((b) => ({ ...b, name: `${c.name} · ${b.name}` })))),
    [courses, filters.course]
  );
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const criteria = data?.criteria || [];
  const totals = data?.totals;

  return (
    <div>
      <PageHeader title="Faculty feedback" subtitle="What students say about the faculty who teach them, rated 1 to 5. Students rate each module once their batch has started it." />

      <Card className="mb-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field label="Course">
            <select className={selectCls} value={filters.course} onChange={(e) => set({ course: e.target.value, batch: "" })}>
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Batch">
            <select className={selectCls} value={filters.batch} onChange={(e) => set({ batch: e.target.value })}>
              <option value="">All batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From">
            <input type="date" className={inputCls} value={filters.from} onChange={(e) => set({ from: e.target.value })} />
          </Field>
          <Field label="To">
            <input type="date" className={inputCls} value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </Field>
        </div>
      </Card>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <StatCard label="Average rating" value={totals?.overall ? `${totals.overall.toFixed(1)} / 5` : "—"} icon={FiStar} />
            <StatCard label="Answers" value={totals?.responses ?? 0} />
            <StatCard label="Students who answered" value={totals?.students ?? 0} />
          </div>
          <Card padded={false} title="By faculty" subtitle="Click a name to read every answer and comment">
            <div className="pt-2">
              <Table
                rows={data?.faculty || []}
                rowKey={(r) => r.faculty._id || r.faculty.name}
                onRowClick={(r) => r.faculty._id && setOpen(r.faculty)}
                empty={<EmptyState icon={FiMessageSquare} title="No feedback yet" text="Students give feedback from the Feedback page of their portal." />}
                columns={[
                  {
                    key: "faculty",
                    title: "Faculty",
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-slate-700">{r.faculty.name}</p>
                        <p className="text-xs text-slate-400">
                          {r.count} answer{r.count === 1 ? "" : "s"} · {r.batches} batch{r.batches === 1 ? "" : "es"}
                        </p>
                      </div>
                    ),
                  },
                  { key: "overall", title: "Overall", render: (r) => <Score value={r.overall} big /> },
                  ...criteria.map((c) => ({
                    key: c.key,
                    title: c.label,
                    className: "hidden lg:table-cell",
                    render: (r) => <Score value={r.criteria[c.key]} />,
                  })),
                  {
                    key: "low",
                    title: "Low ratings",
                    align: "right",
                    render: (r) => (r.low ? <span className="text-xs font-semibold text-red-600">{r.low}</span> : <span className="text-xs text-slate-300">0</span>),
                  },
                ]}
              />
            </div>
          </Card>
        </>
      )}
      <AnswersDrawer faculty={open} filters={filters} criteria={criteria} onClose={() => setOpen(null)} />
    </div>
  );
};

export default Feedback;
