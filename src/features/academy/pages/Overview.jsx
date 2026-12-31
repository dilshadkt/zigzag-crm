import React from "react";
import { useNavigate } from "react-router-dom";
import { FiAlertCircle, FiAward, FiBookOpen, FiCalendar, FiClipboard, FiDollarSign, FiEdit3, FiUsers } from "react-icons/fi";
import { Card, ErrorState, PageHeader, Spinner, StatCard, StatusBadge } from "../../accounts/components/ui";
import { useAcademyOverview } from "../hooks/useAcademy";
import { useAcademy } from "../context";
import DeliveryCard from "../components/DeliveryCard";
import { ENROLLMENT_STATUS, PAYMENT_MODE_LABELS, fmtCompact, fmtDay, fmtMoney } from "../utils";

const Overview = () => {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useAcademyOverview();
  const { permissions: p } = useAcademy();
  // Cards only lead to tabs this role can open
  const go = (allowed, to) => (allowed ? () => navigate(to) : undefined);

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const s = data.stats;
  // Each part shows only with its tab (the API leaves the others out)
  const fees = p.viewFees && s.collectedThisMonth !== null;
  const tasks = p.viewTasks && s.submissionsToReview !== null;
  const attendance = p.viewAttendance && Array.isArray(data.unmarkedToday);
  const exams = p.viewExams && s.examsDue > 0;
  const attention = tasks || p.viewCertificates || attendance || exams;

  return (
    <div className="space-y-4">
      <PageHeader title="Overview" subtitle={`Today, ${fmtDay(data.today)}`} />

      <div className={`grid grid-cols-2 ${fees ? "lg:grid-cols-4" : ""} gap-3`}>
        <StatCard label="Active students" value={s.activeStudents} sub={`${s.totalStudents} in total`} icon={FiUsers} onClick={go(p.viewStudents, "/academy/students")} />
        <StatCard label="Ongoing batches" value={s.ongoingBatches} sub={`${s.activeCourses} open courses`} icon={FiBookOpen} onClick={go(p.viewCourses, "/academy/courses")} />
        {fees && (
          <>
            <StatCard label="Collected this month" value={fmtCompact(s.collectedThisMonth)} tone="good" icon={FiDollarSign} onClick={go(true, "/academy/fees")} />
            <StatCard
              label="Overdue fees"
              value={fmtCompact(s.overdueAmount)}
              sub={`${s.overdueStudents} enrollment${s.overdueStudents === 1 ? "" : "s"} · ${fmtCompact(s.outstanding)} outstanding`}
              tone={s.overdueAmount > 0 ? "bad" : "default"}
              icon={FiAlertCircle}
              onClick={go(true, "/academy/fees?status=overdue")}
            />
          </>
        )}
      </div>

      <DeliveryCard />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {attention && (
        <Card title="Needs attention" className="lg:col-span-1">
          <ul className="space-y-3 text-sm">
            {tasks && (
            <li>
              <button className="flex items-center gap-3 w-full text-left hover:text-[#3F8CFF]" onClick={() => navigate("/academy/tasks")}>
                <FiClipboard className="text-amber-500 shrink-0" />
                <span>
                  <b>{s.submissionsToReview}</b> submission{s.submissionsToReview === 1 ? "" : "s"} to review
                </span>
              </button>
            </li>
            )}
            {s.pendingLeaves > 0 && (
            <li>
              <button className="flex items-center gap-3 w-full text-left hover:text-[#3F8CFF]" onClick={() => navigate("/academy/attendance?view=leave")}>
                <FiCalendar className="text-amber-500 shrink-0" />
                <span>
                  <b>{s.pendingLeaves}</b> leave request{s.pendingLeaves === 1 ? "" : "s"} waiting
                </span>
              </button>
            </li>
            )}
            {exams && (
            <li>
              <button className="flex items-center gap-3 w-full text-left hover:text-[#3F8CFF]" onClick={() => navigate("/academy/exams?status=scheduled")}>
                <FiEdit3 className="text-amber-500 shrink-0" />
                <span>
                  <b>{s.examsDue}</b> exam{s.examsDue === 1 ? "" : "s"} held but results not published
                </span>
              </button>
            </li>
            )}
            {p.viewCertificates && (
            <li>
              <button className="flex items-center gap-3 w-full text-left hover:text-[#3F8CFF]" onClick={() => navigate("/academy/certificates")}>
                <FiAward className="text-violet-500 shrink-0" />
                <span>Certificates for completed students</span>
              </button>
            </li>
            )}
            {attendance && (
            <li className={tasks || p.viewCertificates ? "pt-2 border-t border-slate-100" : ""}>
              <p className="flex items-center gap-3 font-semibold text-slate-700 mb-2">
                <FiCalendar className="text-slate-400" /> Attendance not marked today
              </p>
              {data.unmarkedToday.length === 0 ? (
                <p className="text-xs text-emerald-600 pl-7">Every class today is marked.</p>
              ) : (
                <ul className="space-y-1 pl-7">
                  {data.unmarkedToday.map((b) => (
                    <li key={b._id}>
                      <button className="text-xs text-left hover:text-[#3F8CFF]" onClick={() => navigate(`/academy/attendance?batch=${b._id}`)}>
                        <b>{b.course}</b> · {b.name}
                        {b.timing ? ` · ${b.timing}` : ""}
                        {b.trainer ? <span className="text-slate-400"> · {b.trainer}</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
            )}
          </ul>
        </Card>
        )}

        <Card title="Enrollments by status">
          <ul className="space-y-2">
            {Object.keys(ENROLLMENT_STATUS).map((k) => (
              <li key={k} className="flex items-center justify-between">
                <StatusBadge status={k} map={ENROLLMENT_STATUS} />
                <span className="text-sm font-bold text-slate-700 tabular-nums">{s.enrollmentsByStatus[k] || 0}</span>
              </li>
            ))}
          </ul>
        </Card>

        {fees && (
        <Card title="Latest payments">
          {data.recentPayments.length === 0 ? (
            <p className="text-xs text-slate-400">No payments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-50">
              {data.recentPayments.map((p) => (
                <li key={p._id}>
                  <button className="flex items-center justify-between gap-3 w-full py-2 text-left" onClick={() => navigate(`/academy/students/${p.student?._id}`)}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-700 truncate">{p.student?.name}</span>
                      <span className="block text-xs text-slate-400">
                        {fmtDay(p.date)} · {PAYMENT_MODE_LABELS[p.mode] || p.mode}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-emerald-700 tabular-nums">{fmtMoney(p.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        )}
      </div>
    </div>
  );
};

export default Overview;
