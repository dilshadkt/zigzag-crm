import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiAlertTriangle, FiAward, FiEyeOff, FiFileText, FiLock, FiPaperclip, FiPlus } from "react-icons/fi";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner, Table, btnGhost, btnPrimary } from "../../accounts/components/ui";
import { useHr } from "../context";
import { usePolicies } from "../hooks/useHr";
import PolicyDrawer from "../components/PolicyDrawer";
import PolicyEditDrawer from "../components/PolicyEditDrawer";
import PolicyReport from "../components/PolicyReport";
import { KIND_CHIP, audienceText, fmtDay } from "../utils";

const Progress = ({ doc }) => {
  if (!doc.progress) return <span className="text-xs text-slate-400">{doc.asked} to be sent</span>;
  const { total, done, overdue } = doc.progress;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="min-w-[140px]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">
          {done}/{total} {doc.requiresAck ? "acknowledged" : "viewed"}
        </span>
        {overdue > 0 && <span className="font-semibold text-red-600">{overdue} overdue</span>}
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full ${pct === 100 ? "bg-emerald-500" : "bg-[#3F8CFF]"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

/**
 * HR › Policies: every HR document in one place (policies, SOPs, handbooks,
 * circulars, notices, reports, appreciation / warning letters), who it went
 * to, who viewed and acknowledged it, and a report to export.
 */
const Policies = () => {
  const { permissions: p } = useHr();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("published");
  const [type, setType] = useState("all");
  // false, or the defaults of the new document ({} or { kind: "warning" })
  const [adding, setAdding] = useState(false);
  const isReport = status === "report";
  const { data, isLoading, isError, error, refetch } = usePolicies({ status: isReport ? "published" : status, type: type === "all" ? undefined : type });
  const docs = data?.documents || [];
  const counts = data?.counts || {};
  const openId = params.get("open");
  const setOpen = (id) => setParams(id ? { open: id } : {}, { replace: true });

  return (
    <div>
      <PageHeader
        title="Policies & documents"
        subtitle="Policies, SOPs, handbooks, circulars, notices and reports for staff, and private letters to chosen people. See who was sent each one, who viewed it and who acknowledged it."
        actions={
          p.managePolicies && (
            <div className="flex flex-wrap gap-2">
              <button className={btnGhost} onClick={() => setAdding({ kind: "appreciation" })} data-testid="policy-new-appreciation">
                <FiAward className="text-emerald-600" /> Appreciation
              </button>
              <button className={btnGhost} onClick={() => setAdding({ kind: "warning" })} data-testid="policy-new-warning">
                <FiAlertTriangle className="text-red-500" /> Warning letter
              </button>
              <button className={btnPrimary} onClick={() => setAdding({})} data-testid="policy-new">
                <FiPlus /> New document
              </button>
            </div>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SegmentedTabs
          value={type}
          onChange={setType}
          tabs={[
            { value: "all", label: "All types" },
            { value: "general", label: "For staff" },
            { value: "personal", label: "Letters" },
          ]}
        />
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: "published", label: "Published", count: counts.published },
            { value: "draft", label: "Drafts", count: counts.draft },
            { value: "archived", label: "Archived", count: counts.archived },
            { value: "report", label: "Report" },
          ]}
        />
      </div>
      {isReport ? (
        <PolicyReport type={type} onOpen={setOpen} />
      ) : isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : docs.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title={status === "published" ? "Nothing published yet" : status === "draft" ? "No drafts" : "Nothing archived"}
          text={status === "published" && p.managePolicies ? "Add a document, then publish it to send it to staff." : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-100 rounded-2xl" data-testid="policy-list">
          <Table
            rows={docs}
            onRowClick={(d) => setOpen(d._id)}
            columns={[
              {
                key: "title",
                title: "Document",
                render: (d) => (
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <span className="truncate">{d.title}</span>
                      {d.file && <FiPaperclip className="shrink-0 text-slate-300" />}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className={`rounded px-1.5 py-px text-[10px] font-bold ${KIND_CHIP[d.kind] || KIND_CHIP.policy}`}>{d.kindLabel}</span>
                      {d.confidential && <FiLock title="Confidential: only the people it is sent to see it" />}
                      {!d.requiresAck && <FiEyeOff title="Just for reading: no acknowledgement needed" />}
                      {d.version > 1 ? `version ${d.version}` : ""}
                    </p>
                  </div>
                ),
              },
              {
                key: "for",
                title: "For",
                render: (d) => (
                  <span className="text-xs text-slate-600">{audienceText(d.audience)}</span>
                ),
              },
              {
                key: "date",
                title: status === "draft" ? "Last changed" : "Published",
                render: (d) => (
                  <div className="text-xs text-slate-600">
                    <p>{fmtDay(status === "draft" ? d.updatedAt : d.versionAt)}</p>
                    {d.dueDate && <p className="text-[11px] text-slate-400">Due {fmtDay(d.dueDate)}</p>}
                  </div>
                ),
              },
              { key: "progress", title: "Progress", render: (d) => <Progress doc={d} /> },
            ]}
          />
        </div>
      )}
      <PolicyEditDrawer
        isOpen={Boolean(adding)}
        defaults={adding || undefined}
        onClose={() => setAdding(false)}
        onSaved={(doc) => {
          setStatus("draft");
          if (doc?._id) setOpen(doc._id);
        }}
      />
      <PolicyDrawer policyId={openId} onClose={() => setOpen(null)} />
    </div>
  );
};

export default Policies;
