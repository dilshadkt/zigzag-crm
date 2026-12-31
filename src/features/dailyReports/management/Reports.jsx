import React, { useState } from "react";
import { FiFileText } from "react-icons/fi";
import { Card, EmptyState, ErrorState, Pagination, Spinner, StatusBadge, inputCls } from "../../accounts/components/ui";
import { useSettled } from "../../taskRequests/utils";
import { dayText } from "../utils";
import { useHistory, useOverview } from "./api";
import { FREQUENCY, SENT_STATUS, periodText } from "./utils";

const History = ({ onOpen }) => {
  const [page, setPage] = useState(1);
  const [words, setWords] = useState("");
  const [state, setState] = useState("");
  const q = useSettled(words.trim());
  const { data, isLoading, isError, error, refetch } = useHistory({ page, ...(q ? { q } : {}), ...(state ? { state } : {}) });
  return (
    <Card title="Sent reports">
      <div className="flex flex-wrap gap-2 mb-3">
        <input className={`${inputCls} sm:!w-64`} aria-label="Search reports" placeholder="Search name, department, person" value={words} onChange={(e) => { setWords(e.target.value); setPage(1); }} />
        <select className={`${inputCls} !w-auto`} aria-label="Show" value={state} onChange={(e) => { setState(e.target.value); setPage(1); }}><option value="">All</option><option value="toReview">Waiting for review</option></select>
      </div>
      {isLoading ? <Spinner /> : isError ? <ErrorState error={error} onRetry={refetch} /> : data.reports.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : (
        <>
          <ul className="divide-y divide-slate-100">
            {data.reports.map((r) => (
              <li key={r._id}>
                <button type="button" className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50" onClick={() => onOpen(r._id)}>
                  <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800 break-words">{[r.name, r.departmentName].filter(Boolean).join(": ")}</span><span className="block text-xs text-slate-500">{[r.code, periodText(r.frequency, r.from, r.to), r.authorName, r.late && "sent late"].filter(Boolean).join(" · ")}</span></span>
                  <StatusBadge status={r.shown} map={SENT_STATUS} />
                </button>
              </li>
            ))}
          </ul>
          <Pagination page={page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      )}
    </Card>
  );
};

/** What this person writes, and every sent report they may read. */
const Reports = ({ onWrite, onOpen }) => {
  const { data, isLoading, isError, error, refetch } = useOverview();
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const forms = new Map();
  data.rows.forEach((r) => forms.set(r.template, [...(forms.get(r.template) || []), r]));
  return (
    <div className="space-y-4">
      {forms.size === 0 && <EmptyState icon={FiFileText} title="No reports for you to write" />}
      {[...forms.values()].map((rows) => (
        <Card key={rows[0].template} title={rows[0].name} subtitle={[rows[0].code, FREQUENCY[rows[0].frequency], rows[0].purpose].filter(Boolean).join(" · ")}>
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.subject + r.from}>
                <button type="button" className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50" onClick={() => (r.report ? onOpen(r.report._id) : onWrite(r))}>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">{[r.audience === "department" && r.subjectName, periodText(r.frequency, r.from, r.to)].filter(Boolean).join(", ")}</span>
                    <span className={`block text-xs ${r.overdue ? "font-semibold text-red-600" : "text-slate-500"}`}>{r.report ? `Sent by ${r.report.authorName}` : `${r.running ? "Still running, due" : "Due"} ${dayText(r.dueDay)}${r.overdue ? ", not sent" : ""}`}</span>
                  </span>
                  {r.report ? <StatusBadge status={r.report.shown} map={SENT_STATUS} /> : <span className="text-xs font-semibold text-[#3F8CFF] whitespace-nowrap">{r.started ? "Continue" : "Write"}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <History onOpen={onOpen} />
    </div>
  );
};

export default Reports;
