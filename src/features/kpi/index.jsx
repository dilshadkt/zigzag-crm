import React from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner } from "../accounts/components/ui";
import { useAuth } from "../../hooks/useAuth";
import { useKpiWaiting } from "./api";
import Adjustments from "./adjustments";
import MyScore from "./MyScore";
import Reviews from "./reviews";

/** /my-kpi: my own score; the team's reviews and adjustments for whoever reviews. */
const MyKpi = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const staff = Boolean(user) && !["client", "student"].includes(user.role);
  const { data, isLoading, isError, error, refetch } = useKpiWaiting(staff);
  if (user && !staff) return <Navigate to="/unauthorized" replace />;
  const reviews = data?.access?.reviews;
  const tabs = [
    user?.role !== "company-admin" && { value: "mine", label: "My score" },
    reviews && { value: "team", label: "Reviews", count: (data.review?.length || 0) + (data.calibrate?.length || 0) + (data.approve?.length || 0) || undefined },
    (reviews || data?.access?.adjust) && { value: "adjustments", label: "Adjustments", count: data.adjustments || undefined },
  ].filter(Boolean);
  const asked = params.get("tab");
  const tab = tabs.some((t) => t.value === asked) ? asked : tabs[0]?.value;
  return (
    <section className="h-full overflow-y-auto bg-white rounded-3xl p-5">
      <PageHeader title={reviews ? "KPI" : "My KPI"} subtitle={data?.enabled && data.mode === "pilot" ? "Pilot mode: for checking only, no effect on pay" : undefined} />
      {isLoading ? <Spinner /> : isError ? <ErrorState error={error} onRetry={refetch} /> : !data.enabled ? <EmptyState title="KPI is not set up yet" text="An admin starts it under Settings, KPI Setup." /> : (
        <>
          {tabs.length > 1 && <div className="mb-5"><SegmentedTabs tabs={tabs} value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })} /></div>}
          {tab === "mine" && <MyScore />}
          {tab === "team" && <Reviews />}
          {tab === "adjustments" && <Adjustments />}
        </>
      )}
    </section>
  );
};

export default MyKpi;
