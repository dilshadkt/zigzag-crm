import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiFileText, FiPaperclip, FiPlus } from "react-icons/fi";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner, Table, btnPrimary } from "../../accounts/components/ui";
import { useHr } from "../context";
import { usePolicies } from "../hooks/useHr";
import PolicyDrawer from "../components/PolicyDrawer";
import PolicyEditDrawer from "../components/PolicyEditDrawer";
import { fmtDay } from "../utils";

const Progress = ({ doc }) => {
  if (!doc.progress) return <span className="text-xs text-slate-400">{doc.asked} to be asked</span>;
  const { total, acknowledged, overdue } = doc.progress;
  const pct = total ? Math.round((acknowledged / total) * 100) : 0;
  return (
    <div className="min-w-[140px]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">
          {acknowledged}/{total} acknowledged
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
 * HR › Policies: privacy policy, leave policy, office notices… uploaded by
 * HR, acknowledged by staff, with who has and who hasn't.
 */
const Policies = () => {
  const { permissions: p } = useHr();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("published");
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isError, error, refetch } = usePolicies({ status });
  const docs = data?.documents || [];
  const counts = data?.counts || {};
  const openId = params.get("open");
  const setOpen = (id) => setParams(id ? { open: id } : {}, { replace: true });

  return (
    <div>
      <PageHeader
        title="Policies & notices"
        subtitle="Share policies and notices with staff. Everyone reads them and acknowledges them; you see who has and who hasn't."
        actions={
          p.managePolicies && (
            <button className={btnPrimary} onClick={() => setAdding(true)} data-testid="policy-new">
              <FiPlus /> New document
            </button>
          )
        }
      />
      <div className="mb-4">
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: "published", label: "Published", count: counts.published },
            { value: "draft", label: "Drafts", count: counts.draft },
            { value: "archived", label: "Archived", count: counts.archived },
          ]}
        />
      </div>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : docs.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title={status === "published" ? "Nothing published yet" : status === "draft" ? "No drafts" : "Nothing archived"}
          text={status === "published" && p.managePolicies ? "Add a policy or notice, then publish it to ask staff to acknowledge it." : undefined}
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
                    <p className="text-[11px] text-slate-400">
                      {d.kindLabel}
                      {d.version > 1 ? ` · version ${d.version}` : ""}
                    </p>
                  </div>
                ),
              },
              {
                key: "for",
                title: "For",
                render: (d) => (
                  <span className="text-xs text-slate-600">{d.audience?.all ? "All staff" : (d.audience?.departments || []).map((x) => x.name).join(", ") || "—"}</span>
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
              { key: "progress", title: "Acknowledged", render: (d) => <Progress doc={d} /> },
            ]}
          />
        </div>
      )}
      <PolicyEditDrawer
        isOpen={adding}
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
