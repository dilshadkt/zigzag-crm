import React, { useState } from "react";
import { FiDownload, FiPlus, FiPrinter } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { downloadCsv } from "../../accounts/utils/format";
import { Drawer, ErrorState, Field, Spinner, StatusBadge, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { dayText, idOf, printPage, stamp } from "../utils";
import ActionForm from "./ActionForm";
import Figures from "./Figures";
import { useReviewManagement, useSentReport } from "./api";
import { SENT_STATUS, answerText, periodText, reportBlocks, reportRows } from "./utils";

const HISTORY = { sent: "Sent", corrected: "Corrected", asked: "Question asked", reviewed: "Reviewed", acknowledged: "Acknowledged" };

const Version = ({ version }) => (
  <div className="space-y-4">
    {version.fields.map((f) => (
      <div key={f.key}>
        <h4 className="text-sm font-bold text-slate-800">{f.label}</h4>
        <p className="text-sm text-slate-700 whitespace-pre-wrap break-words">{answerText(f, version.answers?.[f.key]) || <span className="text-slate-400">Not answered</span>}</p>
      </div>
    ))}
    {version.evidence?.length > 0 && <div><h4 className="text-sm font-bold text-slate-800">Proof</h4>{version.evidence.map((l) => <a key={l} className="block text-sm text-[#3F8CFF] break-all" href={l} target="_blank" rel="noopener noreferrer">{l}</a>)}</div>}
    <Figures figures={version.figures} />
  </div>
);

/** A sent weekly, monthly or other report, with its review and decisions. */
const ReadReport = ({ id, onClose, onCorrect }) => {
  const { data, isLoading, isError, error, refetch } = useSentReport(id);
  const answer = useReviewManagement();
  const [note, setNote] = useState("");
  const [deciding, setDeciding] = useState(false);
  const report = data?.report;
  const latest = report?.versions[report.versions.length - 1];
  const title = report ? `${report.name}${report.departmentName ? `: ${report.departmentName}` : ""}` : "Report";
  const period = report ? periodText(report.frequency, report.from, report.to) : "";
  const reviewing = data?.canReview && report.status !== "reviewed";
  const act = (kind) => answer.mutateAsync({ id, kind, revision: report.revision, note }).then(() => { setNote(""); if (kind === "review") onClose(); }).catch(() => {});
  return (
    <>
      <Drawer
        isOpen={Boolean(id) && !deciding}
        onClose={onClose}
        title={title}
        subtitle={report ? [report.code, period, report.authorName].filter(Boolean).join(" · ") : ""}
        width="max-w-3xl"
        footer={
          reviewing ? (
            <>
              <button className={btnGhost} disabled={answer.isPending || !note.trim() || report.status === "clarification"} onClick={() => act("question")}>Ask a question</button>
              <button className={btnPrimary} disabled={answer.isPending} onClick={() => act("review")}>Finish review</button>
            </>
          ) : data?.isAuthor ? (
            <>
              <button className={btnGhost} onClick={() => onCorrect(report)}>{report.status === "clarification" ? "Answer and correct" : "Correct this report"}</button>
              {report.needsAcknowledgement && report.status === "reviewed" && !report.acknowledgedAt && <button className={btnPrimary} disabled={answer.isPending} onClick={() => act("acknowledge")}>I have read the review</button>}
            </>
          ) : null
        }
      >
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : report ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={report.shown} map={SENT_STATUS} />
              {report.late && <span className="text-xs font-semibold text-amber-700">Sent late</span>}
              <span className="ml-auto flex gap-2">
                <button className={btnSmall} onClick={() => downloadCsv(`${title} ${report.from}.csv`, reportRows(`${title}, ${period}`, latest))}><FiDownload /> CSV</button>
                <button className={btnSmall} onClick={() => printPage(title, [report.code, period, `by ${report.authorName}`].filter(Boolean).join(", "), reportBlocks(latest)) || toast.error("Allow pop-ups to print")}><FiPrinter /> Print / PDF</button>
              </span>
            </div>
            {report.question && <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-800"><b>Question:</b> {report.question}</p>}
            {report.reviewedAt && <p className="text-sm text-slate-700">Reviewed by {report.reviewerName}, {stamp(report.reviewedAt)}{report.reviewNote && <span className="block whitespace-pre-wrap break-words">{report.reviewNote}</span>}</p>}
            <section>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-800">Decisions from this report</h4>
                {data.mayDecide && <button className={btnSmall} onClick={() => setDeciding(true)}><FiPlus /> Record a decision</button>}
              </div>
              {data.actions.length === 0 && <p className="text-xs text-slate-500">None yet.</p>}
              <ul className="divide-y divide-slate-100">
                {data.actions.map((a) => (
                  <li key={a._id} className="py-2 text-sm text-slate-700 break-words">{a.title}<span className={`block text-xs ${a.status === "open" && a.dueDay < data.today ? "text-red-600 font-semibold" : "text-slate-500"}`}>{a.status === "open" ? `${a.ownerName}, by ${dayText(a.dueDay)}` : `${a.ownerName}: ${a.outcome}`}</span></li>
                ))}
              </ul>
            </section>
            <Version version={latest} />
            {reviewing && <Field label="Remark or question"><textarea className={inputCls} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
            {report.versions.length > 1 && (
              <section className="space-y-2">
                <h4 className="text-sm font-bold text-slate-800">Earlier versions</h4>
                {report.versions.slice(0, -1).reverse().map((v) => <details key={v.no} className="rounded-xl border border-slate-200 px-4 py-3"><summary className="cursor-pointer text-sm text-slate-700">Sent {stamp(v.at)} by {v.name}</summary><div className="pt-3"><Version version={v} /></div></details>)}
              </section>
            )}
            <ul className="space-y-1 text-xs text-slate-500">{report.history.map((h, i) => <li key={i}>{`${HISTORY[h.action] || h.action} by ${h.name}, ${stamp(h.at)}${h.note ? `: ${h.note}` : ""}`}</li>)}</ul>
          </div>
        ) : null}
      </Drawer>
      <ActionForm isOpen={deciding} source={report ? { type: "report", id: idOf(report), label: `${title}, ${period}` } : null} onClose={() => setDeciding(false)} />
    </>
  );
};

export default ReadReport;
