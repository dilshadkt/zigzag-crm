import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiCheckCircle, FiFileText } from "react-icons/fi";
import { EmptyState, ErrorState, Pagination, SegmentedTabs, Spinner, StatusBadge, btnPrimary } from "../accounts/components/ui";
import { useAuth } from "../../hooks/useAuth";
import ReportDrawer from "./ReportDrawer";
import ReportForm from "./ReportForm";
import Summary from "./Summary";
import TeamDay from "./TeamDay";
import Unfinished from "./Unfinished";
import Management from "./management";
import Decisions from "./management/Decisions";
import { useOverview } from "./management/api";
import OtherWork from "./otherWork/OtherWork";
import OtherWorkDrawer from "./otherWork/OtherWorkDrawer";
import { useMyActions, useMyReports, useWaiting } from "./api";
import { REPORT_STATUS, dayText, fullDay } from "./utils";

const MyReports = ({ onOpen }) => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useMyReports(page);
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.reports.length) return <EmptyState icon={FiFileText} title="No reports yet" text="When you clock out, your report opens already filled in. Check it and send it." />;
  return (
    <>
      <ul className="space-y-2">
        {data.reports.map((r) => (
          <li key={r._id}>
            <button type="button" className="w-full flex items-center justify-between gap-3 border border-slate-100 rounded-2xl p-4 text-left hover:border-[#3F8CFF]/40" onClick={() => onOpen(r)}>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">{fullDay(r.day)}</span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  {r.counts ? [`${r.counts.done} done`, `${r.counts.pending + r.counts.rework} unfinished`, r.counts.moved > 0 && `${r.counts.moved} moved`, r.reviewerName && r.status === "reviewed" && `reviewed by ${r.reviewerName}`].filter(Boolean).join(" · ") : "Filled in, waiting for you to send it"}
                </span>
                {r.reviewNote && <span className="block text-xs text-slate-700 mt-1 break-words">{r.reviewNote}</span>}
              </span>
              <StatusBadge status={r.shown} map={REPORT_STATUS} />
            </button>
          </li>
        ))}
      </ul>
      <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
    </>
  );
};

const MyActions = ({ onOpen }) => {
  const [done, setDone] = useState(false);
  const { data, isLoading, isError, error, refetch } = useMyActions(done);
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} /> Show finished ones</label>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.rows.length === 0 ? (
        <EmptyState icon={FiCheckCircle} title={done ? "Nothing finished yet" : "Nothing to do"} text={done ? "" : "When a head asks you to solve something for a colleague's task, it is listed here."} />
      ) : (
        <ul className="space-y-2">
          {data.rows.map((r) => {
            const asked = r.log.filter((l) => l.type === "action").pop();
            const overdue = !done && r.actionDueDay < data.today;
            return (
              <li key={r._id}>
                <button type="button" className="w-full border border-slate-100 rounded-2xl p-4 text-left hover:border-[#3F8CFF]/40" onClick={() => onOpen(r.reportId)}>
                  <span className="block text-sm font-bold text-slate-800 break-words">{asked?.note}</span>
                  <span className="block text-xs text-slate-500 mt-0.5 break-words">{[r.title, r.projectName, `for ${r.employeeName}`, `asked by ${asked?.name}`].filter(Boolean).join(" · ")}</span>
                  <span className={`block text-xs font-semibold mt-1 ${overdue ? "text-red-600" : "text-slate-600"}`}>{done ? "Finished" : `By ${dayText(r.actionDueDay)}${overdue ? " (overdue)" : ""}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

/** Daily reports: my own, what I was asked to do, and for heads and management the team's. */
const DailyReports = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data: waiting, isLoading } = useWaiting();
  const isEmployee = user?.role === "employee";
  const { data: overview } = useOverview(Boolean(waiting));
  const go = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next, { replace: true });
  };
  const open = (id) => go({ id });
  if (isLoading) return <section className="rounded-2xl bg-white h-full"><Spinner /></section>;

  const tabs = [
    ...(isEmployee ? [{ value: "mine", label: "My reports" }, { value: "actions", label: "For me to do", count: (waiting?.actions || 0) + (waiting?.myActions || 0) || undefined }] : []),
    ...(waiting && (isEmployee || waiting.approves || waiting.cashier) ? [{ value: "other", label: "Other work", count: (waiting.otherToReview || 0) + (waiting.otherAsked || 0) + (waiting.cashOpen || 0) || undefined }] : []),
    ...(waiting?.reviews
      ? [{ value: "team", label: "Team", count: waiting.toReview || undefined }, { value: "open", label: "Unfinished work", count: waiting.escalated || undefined }, { value: "summary", label: "Week and month" }]
      : []),
    // Heads and management, and staff with a report form of their own
    ...(waiting?.reviews || overview?.rows.length > 0 || params.get("view") === "management" ? [{ value: "management", label: waiting?.reviews ? "Management" : "My other reports", count: overview?.toReview || undefined }] : []),
  ];
  const view = tabs.find((t) => t.value === params.get("view"))?.value || (isEmployee ? "mine" : "team");
  const toSend = waiting?.toSend;

  return (
    <section className="rounded-2xl bg-white h-full overflow-auto p-4 md:p-6">
      <div className={`${["summary", "open", "management"].includes(view) ? "max-w-5xl" : "max-w-3xl"} mx-auto`}>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Daily reports</h2>
            <p className="text-xs text-slate-500 mt-0.5">What was done each day, what was left, and who solves it.</p>
          </div>
          {toSend && <button className={btnPrimary} onClick={() => go({ write: toSend })}>{toSend === waiting.today ? "Send today's report" : `Send report of ${dayText(toSend)}`}</button>}
        </div>
        {tabs.length > 1 && <div className="mb-4"><SegmentedTabs tabs={tabs} value={view} onChange={(v) => go({ view: v, state: "", id: "", tab: "" })} /></div>}
        {view === "mine" && <MyReports onOpen={(r) => (r.status === "draft" ? go({ write: r.day }) : open(r._id))} />}
        {view === "actions" && <div className="space-y-4"><Decisions mine /><MyActions onOpen={open} /></div>}
        {view === "other" && waiting && <OtherWork waiting={waiting} isEmployee={isEmployee} onOpen={(id) => go({ other: id })} />}
        {view === "management" && <Management params={params} go={go} all={Boolean(waiting?.all)} reviews={Boolean(waiting?.reviews)} />}
        {view === "team" && <TeamDay day={params.get("day") || ""} onDay={(day) => go({ day })} onOpen={open} />}
        {view === "open" && <Unfinished state={params.get("state") || "waiting"} onState={(state) => go({ state })} onOpen={open} />}
        {view === "summary" && waiting && <Summary today={waiting.today} onOpen={open} />}
      </div>
      <ReportDrawer key={params.get("id") || "none"} id={params.get("id")} onClose={() => go({ id: "" })} onCorrect={(day) => go({ id: "", write: day })} onOtherWork={(id) => go({ id: "", other: id })} />
      <OtherWorkDrawer id={params.get("other")} onClose={() => go({ other: "" })} />
      <ReportForm day={params.get("write")} onClose={() => go({ write: "" })} />
    </section>
  );
};

export default DailyReports;
