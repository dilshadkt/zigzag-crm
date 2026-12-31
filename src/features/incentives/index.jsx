import React from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner } from "../accounts/components/ui";
import { useAuth } from "../../hooks/useAuth";
import { useIncentivesWaiting } from "./api";
import { ModeBadge } from "./shared";
import Mine from "./Mine";
import Month from "./Month";
import Rules from "./Rules";
import Sales from "./Sales";
import Settings from "./Settings";

/** /incentives: my own commission; the monthly statement, sales and rules for those who work on them. */
const Incentives = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const staff = Boolean(user) && !["client", "student"].includes(user.role);
  const { data, isLoading, isError, error, refetch } = useIncentivesWaiting(staff);
  if (user && !staff) return <Navigate to="/unauthorized" replace />;
  const access = data?.access || {};
  const tabs = !data?.enabled ? [] : [
    access.any && { value: "month", label: "Monthly statement" },
    (access.configure || access.reconcile) && { value: "sales", label: "Sales and payments" },
    access.any && { value: "rules", label: "Commission rules" },
    access.any && { value: "settings", label: "Settings" },
    data.visible && { value: "mine", label: "My incentives" },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.value === params.get("tab")) ? params.get("tab") : tabs[0]?.value;
  return (
    <section className="h-full overflow-y-auto bg-white rounded-3xl p-5">
      <PageHeader title="Incentives" badge={data?.enabled && <ModeBadge pilot={data.mode !== "live"} />} subtitle={data?.enabled && data.mode !== "live" ? "Preview: for checking only. Nothing is paid and no salary changes." : undefined} />
      {isLoading ? <Spinner /> : isError ? <ErrorState error={error} onRetry={refetch} /> : !data.enabled ? (
        access.approve ? <Settings /> : <EmptyState title="Incentives are not set up yet" text="An admin starts them on this page." />
      ) : !tabs.length ? <EmptyState title="Nothing here for you yet" text="Your commission shows here once a sale is in your name." /> : (
        <>
          {tabs.length > 1 && <SegmentedTabs tabs={tabs} value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })} />}
          <div className="mt-4">
            {tab === "month" && <Month />}
            {tab === "sales" && <Sales />}
            {tab === "rules" && <Rules />}
            {tab === "settings" && <Settings />}
            {tab === "mine" && <Mine />}
          </div>
        </>
      )}
    </section>
  );
};

export default Incentives;
