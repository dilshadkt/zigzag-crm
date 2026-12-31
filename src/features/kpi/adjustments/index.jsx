import React, { useState } from "react";
import { FiPlus } from "react-icons/fi";
import { EmptyState, ErrorState, Spinner, btnPrimary, inputCls } from "../../accounts/components/ui";
import { useAdjustments } from "../api";
import { Box, MonthPicker, Note } from "../components";
import { ADJUSTMENT_STATUS, monthText, thisMonth } from "../utils";
import AdjustmentForm from "./AdjustmentForm";
import AdjustmentList from "./AdjustmentList";

const Adjustments = () => {
  // Waiting ones of every month first: an older month must not hide them
  const [all, setAll] = useState(true);
  const [month, setMonth] = useState(thisMonth());
  const [status, setStatus] = useState("");
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isError, error, refetch } = useAdjustments(all ? {} : { month });
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const count = (s) => data.rows.filter((r) => r.status === s).length;
  const rows = data.rows.filter((r) => !status || r.status === status).sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> All months</label>
        {!all && <MonthPicker value={month} onChange={setMonth} />}
        <select className={`${inputCls} !w-auto`} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{Object.entries(ADJUSTMENT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
        {data.access.adjust && <button className={`${btnPrimary} ml-auto`} onClick={() => setAdding(true)}><FiPlus /> New adjustment</button>}
      </div>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Box label="Pending" value={count("pending")} tone={count("pending") ? "text-amber-600" : undefined} />
        <Box label="Approved" value={count("approved")} />
        <Box label="Period" value={all ? "All" : monthText(month)} />
      </div>
      {rows.length ? <AdjustmentList rows={rows} /> : <EmptyState title="No adjustments" text="Use one for verified work or a wrong deduction the CRM can't see." />}
      <div className="mt-4"><Note>Points go into the Points Ledger once and feed the matching KPI from there. A change to a KPI's figure adds no points.</Note></div>
      {adding && <AdjustmentForm onClose={() => setAdding(false)} />}
    </div>
  );
};

export default Adjustments;
