import React, { useState } from "react";
import { FiDownload, FiLock } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { EmptyState, ErrorState, SegmentedTabs, Spinner, Table, btnSmall } from "../../accounts/components/ui";
import { hrApi } from "../api/hrApi";
import { usePolicyReport } from "../hooks/useHr";
import { KIND_CHIP, errorMessage, fmtDay } from "../utils";

const Count = ({ value, tone }) => <span className={`text-xs font-semibold ${value ? tone : "text-slate-300"}`}>{value}</span>;

/**
 * HR › Policies › Report: every document with its numbers, and every person
 * with what they still have to do. Export gives one CSV row per person per
 * document (sent, viewed, acknowledged with date, time and version).
 */
const PolicyReport = ({ type, onOpen }) => {
  const [view, setView] = useState("documents");
  const [status, setStatus] = useState("published");
  const [exporting, setExporting] = useState(false);
  const params = { status, type: type === "all" ? undefined : type };
  const { data, isLoading, isError, error, refetch } = usePolicyReport(params);
  const docs = data?.documents || [];
  const people = data?.people || [];

  const exportCsv = async () => {
    setExporting(true);
    try {
      await hrApi.exportPolicyReport(params);
    } catch (e) {
      toast.error(errorMessage(e, "Could not export"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-3" data-testid="policy-report">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedTabs
          value={view}
          onChange={setView}
          tabs={[
            { value: "documents", label: "By document", count: docs.length },
            { value: "people", label: "By employee", count: people.length },
          ]}
        />
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: "published", label: "Published" },
            { value: "all", label: "Including archived" },
          ]}
        />
        <button className={`${btnSmall} ml-auto`} onClick={exportCsv} disabled={exporting || !docs.length} data-testid="policy-report-export">
          <FiDownload /> {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </div>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !docs.length ? (
        <EmptyState title="Nothing to report" text="Publish a document to see who has read and acknowledged it." />
      ) : view === "documents" ? (
        <div className="bg-white border border-slate-100 rounded-2xl">
          <Table
            rows={docs}
            onRowClick={(d) => onOpen(d._id)}
            columns={[
              {
                key: "title",
                title: "Document",
                render: (d) => (
                  <div>
                    <p className="font-semibold text-slate-800">{d.title}</p>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className={`rounded px-1.5 py-px text-[10px] font-bold ${KIND_CHIP[d.kind] || KIND_CHIP.policy}`}>{d.kindLabel}</span>
                      {d.confidential && <FiLock title="Confidential" />}v{d.version}
                      {d.status === "archived" && " · archived"}
                    </p>
                  </div>
                ),
              },
              { key: "sent", title: "Sent", render: (d) => <span className="text-xs text-slate-600">{fmtDay(d.versionAt)}</span> },
              { key: "total", title: "Sent to", render: (d) => <Count value={d.progress.total} tone="text-slate-700" /> },
              { key: "viewed", title: "Viewed", render: (d) => <Count value={d.progress.viewed} tone="text-[#3F8CFF]" /> },
              {
                key: "ack",
                title: "Acknowledged",
                render: (d) => (d.requiresAck ? <Count value={d.progress.acknowledged} tone="text-emerald-600" /> : <span className="text-[11px] text-slate-400">Not needed</span>),
              },
              { key: "pending", title: "Pending", render: (d) => <Count value={d.progress.pending} tone="text-amber-600" /> },
              { key: "overdue", title: "Overdue", render: (d) => <Count value={d.progress.overdue} tone="text-red-600" /> },
            ]}
          />
        </div>
      ) : (
        <div className="bg-white border border-slate-100 rounded-2xl" data-testid="policy-report-people">
          <Table
            rows={people}
            columns={[
              {
                key: "name",
                title: "Employee",
                render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-800">{r.name}</p>
                    <p className="text-[11px] text-slate-400">{[r.position, r.department].filter(Boolean).join(" · ")}</p>
                  </div>
                ),
              },
              { key: "total", title: "Documents", render: (r) => <Count value={r.total} tone="text-slate-700" /> },
              { key: "done", title: "Done", render: (r) => <Count value={r.done} tone="text-emerald-600" /> },
              { key: "pending", title: "Pending", render: (r) => <Count value={r.pending} tone="text-amber-600" /> },
              { key: "overdue", title: "Overdue", render: (r) => <Count value={r.overdue} tone="text-red-600" /> },
            ]}
          />
        </div>
      )}
    </div>
  );
};

export default PolicyReport;
