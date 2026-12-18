import React from "react";
import { Link } from "react-router-dom";
import { FiAward } from "react-icons/fi";
import { Card, Spinner, StatusBadge } from "../../accounts/components/ui";
import { useStudentExams } from "../hooks/useAcademy";
import { EXAM_CHAIN, EXAM_RESULT, EXAM_TYPES, fmtExamTime, fmtMarks } from "../utils";

/** A student's exams on their staff page: each exam with every attempt. */
const StudentExamsCard = ({ studentId, canOpenExam }) => {
  const { data, isLoading } = useStudentExams(studentId);
  const exams = data?.exams || [];

  return (
    <Card title="Exams" subtitle="Every attempt is kept, including re-exams" padded={false}>
      {isLoading ? (
        <Spinner />
      ) : exams.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-8">No exams yet.</p>
      ) : (
        <ul className="divide-y divide-slate-50">
          {exams.map((c) => (
            <li key={c.root} className="px-5 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                    {c.title}
                    {c.isFinal && <FiAward className="text-violet-600" title="Final exam" />}
                  </p>
                  <p className="text-xs text-slate-400">
                    {EXAM_TYPES[c.type]?.short} · {c.course?.name}
                    {c.moduleTitle ? ` · ${c.moduleTitle}` : ""}
                  </p>
                </div>
                <StatusBadge status={c.status} map={EXAM_CHAIN} />
              </div>
              <ul className="mt-2 space-y-1">
                {c.attempts.map((a) => {
                  const label = a.exam.attempt === 1 ? "First exam" : `Re-exam ${a.exam.attempt - 1}`;
                  return (
                    <li key={a.exam._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      {canOpenExam ? (
                        <Link to={`/academy/exams/${a.exam._id}`} className="font-semibold text-[#3F8CFF] hover:underline w-24">
                          {label}
                        </Link>
                      ) : (
                        <span className="font-semibold w-24">{label}</span>
                      )}
                      <span className="text-slate-400">{fmtExamTime(a.exam.startsAt)}</span>
                      {a.result ? (
                        <>
                          <span>{a.result.attendance === "absent" ? "Absent" : fmtMarks(a.result.marks, a.exam.totalMarks)}</span>
                          {a.result.percent !== null && a.result.percent !== undefined && <span>{Math.round(a.result.percent)}%</span>}
                          {a.result.grade && <span className="font-semibold">{a.result.grade}</span>}
                          {a.result.result && <StatusBadge status={a.result.result} map={EXAM_RESULT} />}
                          {a.exam.status !== "published" && <span className="text-amber-600">not published</span>}
                        </>
                      ) : (
                        <span className="text-slate-400">{a.exam.status === "published" ? "—" : "Scheduled"}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

export default StudentExamsCard;
