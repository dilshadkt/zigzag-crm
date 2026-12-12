import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiLogOut, FiPlus } from "react-icons/fi";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner, StatusBadge, Table, btnPrimary } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useExits } from "../hooks/useHr";
import StartExitDrawer from "../components/StartExitDrawer";
import ExitDrawer from "../components/ExitDrawer";
import { EXIT_STATUS, EXIT_TYPE_LABELS, daysLabel, fmtDay } from "../utils";

const Exits = () => {
  const { permissions: p } = useHr();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("open");
  const [starting, setStarting] = useState(false);
  const { data, isLoading, isError, error, refetch } = useExits({ status });
  const openId = params.get("open");
  const setOpen = (id) => setParams(id ? { open: id } : {}, { replace: true });
  const exits = data?.exits || [];

  return (
    <div>
      <PageHeader
        title="Exits"
        subtitle="Resignations, terminations and internships ending: notice, checklist, handover, then removal from the CRM."
        actions={
          p.manageExits && (
            <button className={btnPrimary} onClick={() => setStarting(true)}>
              <FiPlus /> Start exit
            </button>
          )
        }
      />
      <div className="mb-4">
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: "open", label: "In progress" },
            { value: "completed", label: "Left" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
      </div>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : exits.length === 0 ? (
        <EmptyState icon={FiLogOut} title={status === "open" ? "Nobody is leaving" : "Nothing here"} />
      ) : (
        <div className="bg-white border border-slate-100 rounded-2xl">
          <Table
            rows={exits}
            onRowClick={(e) => setOpen(e._id)}
            columns={[
              {
                key: "name",
                title: "Employee",
                render: (e) => (
                  <div>
                    <p className="font-semibold text-slate-800">{e.employee?.name}</p>
                    <p className="text-[11px] text-slate-400">{e.employee?.position}</p>
                  </div>
                ),
              },
              { key: "type", title: "Type", render: (e) => EXIT_TYPE_LABELS[e.type] || e.type },
              {
                key: "lwd",
                title: "Last working day",
                render: (e) => (
                  <div>
                    <p>{fmtDay(e.lastWorkingDay)}</p>
                    {e.attention && (
                      <p className={`text-[11px] font-semibold ${e.attention.level === "soon" ? "text-amber-600" : "text-red-600"}`}>{daysLabel(e.attention.days)}</p>
                    )}
                  </div>
                ),
              },
              { key: "status", title: "Status", render: (e) => <StatusBadge status={e.status} map={EXIT_STATUS} /> },
              {
                key: "checklist",
                title: "Checklist",
                render: (e) => (
                  <span className="text-xs text-slate-600">
                    {e.progress.done}/{e.progress.total}
                  </span>
                ),
              },
            ]}
          />
        </div>
      )}
      <StartExitDrawer isOpen={starting} onClose={() => setStarting(false)} onStarted={(exit) => setOpen(exit._id)} />
      <ExitDrawer exitId={openId} onClose={() => setOpen(null)} canManage={p.manageExits} />
    </div>
  );
};

export default Exits;
