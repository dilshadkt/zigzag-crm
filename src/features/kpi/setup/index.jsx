import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Drawer, ErrorState, PageHeader, SegmentedTabs, Spinner, StatusBadge, Table, btnGhost, btnPrimary } from "../../accounts/components/ui";
import { useParity, useSetup } from "../api";
import { MonthPicker } from "../components";
import { shiftMonth, thisMonth } from "../utils";
import Adjustments from "../adjustments";
import Reviews from "../reviews";
import Allocation from "./Allocation";
import Categories from "./Categories";
import MetricForm from "./MetricForm";
import Metrics from "./Metrics";
import Templates from "./Templates";
import { History } from "./shared";

const TABS = [["metrics", "KPI Master"], ["categories", "Categories"], ["templates", "Position Templates"], ["allocation", "Employee Allocation"], ["reviews", "Monthly Reviews"], ["adjustments", "Manual Adjustments"]].map(([value, label]) => ({ value, label }));

/** The Call and Digital KPI beside the same figures read here, before anything replaces them. */
const Parity = ({ onClose }) => {
  const [month, setMonth] = useState(shiftMonth(thisMonth(), -1));
  const { data, isLoading, isError, error } = useParity(month, true);
  const side = (x) => `${x.total} / ${x.target}`;
  return (
    <Drawer isOpen onClose={onClose} width="max-w-2xl" title="Compare with Call and Digital KPI" subtitle="Their settings, pages and points stay as they are">
      <MonthPicker value={month} onChange={setMonth} />
      {isLoading ? <Spinner /> : isError ? <ErrorState error={error} /> : (
        <Table rows={data.rows} rowKey={(r) => `${r.name}${r.kpi}`} empty={<p className="text-sm text-slate-500 text-center py-8">No Call or Digital KPI records in this month</p>} columns={[
          { key: "name", title: "Person", render: (r) => <>{r.name}<span className="block text-xs text-slate-500">{r.kpi}</span></> },
          { key: "old", title: "Existing", align: "right", render: (r) => side(r.old) },
          { key: "unified", title: "KPI Setup", align: "right", render: (r) => side(r.unified) },
          { key: "same", title: "Points", render: (r) => <StatusBadge status={String(r.same)} map={{ true: { label: "Same", cls: "bg-emerald-50 text-emerald-700" }, false: { label: "Different", cls: "bg-red-50 text-red-600" } }} /> },
        ]} />
      )}
      <p className="text-xs text-slate-500 mt-3">The target can be lower in KPI Setup: days off and leave without any work ask for nothing there.</p>
    </Drawer>
  );
};

const KpiSetup = () => {
  const [params, setParams] = useSearchParams();
  const { data: setup, isLoading, isError, error, refetch } = useSetup();
  const [editing, setEditing] = useState(null);
  const [panel, setPanel] = useState(null);
  const tab = TABS.some((t) => t.value === params.get("tab")) ? params.get("tab") : "templates";
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const { access, settings } = setup;
  return (
    <div className="h-full md:overflow-y-auto pr-1">
      <PageHeader
        title="KPI Setup"
        subtitle="Position scorecards made from the CRM's own records. Targets and marks can be changed at any time."
        badge={<StatusBadge status={settings.mode} map={{ pilot: { label: "Pilot mode", cls: "bg-amber-50 text-amber-700" }, live: { label: "Live", cls: "bg-emerald-50 text-emerald-700" } }} />}
        actions={<><button className={btnGhost} onClick={() => setPanel("parity")}>Compare</button><button className={btnGhost} onClick={() => setPanel("history")}>Version history</button>{access.configure && <button className={btnPrimary} onClick={() => setEditing({})}>New KPI</button>}</>}
      />
      <SegmentedTabs tabs={TABS} value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })} />
      <div className="mt-4">
        {tab === "metrics" && <Metrics setup={setup} onEdit={(item) => setEditing({ item })} />}
        {tab === "categories" && <Categories key={settings.updatedAt} setup={setup} />}
        {tab === "templates" && <Templates setup={setup} onEditMetric={(item) => setEditing({ item })} />}
        {tab === "allocation" && <Allocation setup={setup} />}
        {tab === "reviews" && <Reviews />}
        {tab === "adjustments" && <Adjustments />}
      </div>
      {editing && <MetricForm item={editing.item} setup={setup} onClose={() => setEditing(null)} />}
      {panel === "parity" && <Parity onClose={() => setPanel(null)} />}
      <History isOpen={panel === "history"} onClose={() => setPanel(null)} setup={setup} />
    </div>
  );
};

export default KpiSetup;
