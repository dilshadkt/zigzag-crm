import React from "react";
import { useAuth } from "../../hooks/useAuth";
import { useComplexity, useKpiWaiting, useSetComplexity } from "./api";

/** How complex a task is, for the KPI. Hidden until KPI is in use. */
const ComplexityField = ({ taskId }) => {
  const { user } = useAuth();
  const { data: kpi } = useKpiWaiting(Boolean(user) && !["client", "student"].includes(user.role));
  const { data } = useComplexity(taskId, Boolean(kpi?.enabled));
  const save = useSetComplexity();
  if (!data?.enabled || (!data.canEdit && !data.band)) return null;
  const label = data.bands.find((b) => b.key === data.band)?.label;
  return (
    <div className="flex flex-col gap-y-2 mt-5">
      <span className="text-sm text-[#91929E]">Complexity</span>
      {data.canEdit ? (
        <select aria-label="Complexity" className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 bg-white" disabled={save.isPending} value={data.band} onChange={(e) => save.mutate({ task: taskId, band: e.target.value })}>
          <option value="">Not set</option>
          {data.bands.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
        </select>
      ) : <span className="text-sm">{label}</span>}
      {data.canEdit && <span className="text-[11px] text-slate-500">For the KPI only. It can't change once work starts.</span>}
    </div>
  );
};

export default ComplexityField;
