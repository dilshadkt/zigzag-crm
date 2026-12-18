import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FiAward, FiClock, FiDownload, FiEdit3, FiPlay } from "react-icons/fi";
import { studentApi } from "../studentClient";
import { usePortal } from "../portalContext";
import { PageTitle, Panel, Pill } from "../ui";
import { printScorecards } from "../../scorecard";
import { EXAM_CHAIN, EXAM_RESULT, EXAM_TYPES, fmtDuration, fmtExamTime, fmtMarks } from "../../utils";

const MY_STATUS = {
  not_started: { label: "Not started", cls: "bg-slate-100 text-slate-600" },
  in_progress: { label: "In progress", cls: "bg-blue-50 text-blue-700" },
  submitted: { label: "Submitted", cls: "bg-emerald-50 text-emerald-700" },
  scheduled: { label: "Scheduled", cls: "bg-slate-100 text-slate-600" },
  awaiting_results: { label: "Awaiting results", cls: "bg-amber-50 text-amber-700" },
};

const UpcomingCard = ({ exam }) => {
  const online = exam.type === "online";
  const canStart = online && exam.state === "open" && ["not_started", "in_progress"].includes(exam.my.status);
  const status = online && exam.state === "closed" && exam.my.status === "not_started" ? "awaiting_results" : exam.my.status;

  return (
    <div className="rounded-2xl border border-[#EEF3F9] p-4 flex flex-col sm:flex-row sm:items-center gap-3" data-testid="portal-upcoming">
      <div className="flex-1 min-w-0">
        <p className="font-bold text-[#0A1629] flex items-center gap-2 flex-wrap">
          {exam.title}
          {exam.isFinal && <span className="text-[10px] font-bold uppercase text-violet-700 bg-violet-50 rounded px-1.5 py-0.5">Final</span>}
          {exam.attempt > 1 && <span className="text-[10px] font-bold uppercase text-blue-700 bg-blue-50 rounded px-1.5 py-0.5">Re-exam</span>}
        </p>
        <p className="text-xs text-[#7D8592] mt-0.5">
          {EXAM_TYPES[exam.type]?.label}
          {exam.moduleTitle ? ` · ${exam.moduleTitle}` : ""} · {exam.totalMarks} marks · pass {exam.passPercent}%
        </p>
        <p className="text-xs text-[#0A1629] mt-1.5 flex items-center gap-1.5 flex-wrap">
          <FiClock className="text-[#91929E]" />
          {online ? (
            <>
              Opens {fmtExamTime(exam.startsAt)} · closes {fmtExamTime(exam.endsAt)} · {fmtDuration(exam.durationMinutes)} once you start
            </>
          ) : (
            <>
              {fmtExamTime(exam.startsAt)}
              {exam.durationMinutes ? ` · ${fmtDuration(exam.durationMinutes)}` : ""}
            </>
          )}
        </p>
        {exam.instructions && <p className="text-xs text-[#7D8592] mt-1.5 whitespace-pre-wrap">{exam.instructions}</p>}
      </div>
      <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
        <Pill status={status} map={MY_STATUS} />
        {canStart && (
          <Link
            to={`/student/exams/${exam._id}/take`}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-[14px] bg-[#3F8CFF] text-white text-sm font-bold hover:bg-blue-600"
          >
            <FiPlay /> {exam.my.status === "in_progress" ? "Continue test" : "Start test"}
          </Link>
        )}
        {online && exam.state === "upcoming" && <span className="text-[11px] text-[#91929E]">Opens soon</span>}
      </div>
    </div>
  );
};

const Exams = () => {
  const { enrollment, student, academy } = usePortal();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["student-portal", "exams"], queryFn: studentApi.exams, refetchInterval: 60000 });

  // only the course picked in the header
  const batchId = enrollment?.batch?._id;
  const inBatch = (e) => !batchId || e.batch?._id === batchId;
  const upcoming = (data?.upcoming || []).filter(inBatch);
  const results = (data?.results || []).filter(inBatch);

  const download = (chain) =>
    printScorecards({
      academyName: academy?.name || "Academy",
      title: chain.title,
      cards: [
        {
          student,
          exam: chain.latest.exam,
          result: chain.latest,
          history: chain.attempts.map((a) => ({ attempt: a.exam.attempt, marks: a.marks, percent: a.percent, result: a.result })),
        },
      ],
    }) || toast.error("Allow pop-ups to open the scorecard");

  return (
    <div>
      <PageTitle title="Exams" subtitle="Your tests, practicals and final exams, and your published results" />
      {isLoading ? (
        <Panel>
          <p className="text-sm text-[#7D8592] text-center py-6">Loading…</p>
        </Panel>
      ) : isError ? (
        <Panel>
          <div className="text-center py-6">
            <p className="text-sm text-[#7D8592]">Could not load your exams.</p>
            <button className="mt-2 text-sm font-bold text-[#3F8CFF]" onClick={() => refetch()}>
              Try again
            </button>
          </div>
        </Panel>
      ) : (
        <div className="space-y-3">
          <Panel title="Upcoming and open">
            {upcoming.length === 0 ? (
              <div className="text-center py-6 text-[#91929E]">
                <FiEdit3 className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">No exams scheduled.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {upcoming.map((e) => (
                  <UpcomingCard key={e._id} exam={e} />
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Results" subtitle="Results show here once the academy publishes them">
            {results.length === 0 ? (
              <p className="text-sm text-[#91929E] text-center py-6">No results published yet.</p>
            ) : (
              <div className="space-y-2">
                {results.map((c) => {
                  const l = c.latest;
                  return (
                    <div key={c.root} className="rounded-2xl border border-[#EEF3F9] p-4" data-testid="portal-result">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-[#0A1629] flex items-center gap-2">
                            {c.title}
                            {c.isFinal && <FiAward className="text-violet-600" title="Final exam" />}
                          </p>
                          <p className="text-xs text-[#7D8592]">
                            {EXAM_TYPES[c.type]?.label}
                            {c.moduleTitle ? ` · ${c.moduleTitle}` : ""}
                          </p>
                        </div>
                        <Pill status={c.status} map={EXAM_CHAIN} />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                        {[
                          ["Marks", l.attendance === "absent" ? "Absent" : fmtMarks(l.marks, l.exam.totalMarks)],
                          ["Percentage", l.percent === null || l.percent === undefined ? "—" : `${l.percent}%`],
                          ["Grade", l.grade || "—"],
                          ["Result", <Pill key="r" status={l.result} map={EXAM_RESULT} />],
                        ].map(([label, value]) => (
                          <div key={label} className="rounded-xl bg-[#F4F9FD] px-3 py-2">
                            <p className="text-[11px] text-[#91929E] font-semibold">{label}</p>
                            <div className="text-sm font-bold text-[#0A1629] mt-0.5">{value}</div>
                          </div>
                        ))}
                      </div>
                      {l.remarks && <p className="text-xs text-[#7D8592] mt-2">Remarks: {l.remarks}</p>}
                      {c.attempts.length > 1 && (
                        <ul className="mt-2 text-xs text-[#7D8592] space-y-0.5">
                          {c.attempts.map((a) => (
                            <li key={a.exam._id}>
                              {a.exam.attempt === 1 ? "First exam" : `Re-exam ${a.exam.attempt - 1}`} ({fmtExamTime(a.exam.startsAt)}):{" "}
                              {a.attendance === "absent" ? "Absent" : `${fmtMarks(a.marks, a.exam.totalMarks)} · ${EXAM_RESULT[a.result]?.label || "—"}`}
                            </li>
                          ))}
                        </ul>
                      )}
                      {c.status === "reexam_needed" && (
                        <p className="text-xs text-red-600 font-semibold mt-2">You need to take this exam again. The academy will schedule a re-exam.</p>
                      )}
                      <button onClick={() => download(c)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#3F8CFF] hover:underline">
                        <FiDownload /> Scorecard
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
};

export default Exams;
