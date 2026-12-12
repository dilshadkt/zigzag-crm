import React, { useState } from "react";
import { FiBarChart2 } from "react-icons/fi";
import { Card, EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner, StatCard, Table } from "../../accounts/components/ui";
import { useHrReport } from "../hooks/useHr";
import { EXIT_TYPE_LABELS, SOURCE_LABELS } from "../utils";

const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
const EXIT_TYPES = Object.keys(EXIT_TYPE_LABELS);

const Report = () => {
  const [months, setMonths] = useState("12");
  const { data, isLoading, isError, error, refetch } = useHrReport({ months });
  const r = data?.report;

  return (
    <div>
      <PageHeader title="Hiring report" subtitle="Candidates added in the period, how they were found, how fast they were hired, and who left." />
      <div className="mb-4">
        <SegmentedTabs
          value={months}
          onChange={setMonths}
          tabs={[
            { value: "3", label: "3 months" },
            { value: "6", label: "6 months" },
            { value: "12", label: "12 months" },
            { value: "24", label: "24 months" },
          ]}
        />
      </div>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !r || (!r.candidates && !r.exits.length) ? (
        <EmptyState icon={FiBarChart2} title="Nothing in this period yet" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Candidates added" value={r.candidates} />
            <StatCard label="Hired" value={r.hired} />
            <StatCard
              label="Time to hire"
              value={r.timeToHire.averageDays === null ? "—" : `${r.timeToHire.averageDays} days`}
              sub={r.timeToHire.medianDays === null ? "" : `median ${r.timeToHire.medianDays} days`}
            />
            <StatCard
              label="Offers accepted"
              value={r.offers.rate === null ? "—" : `${r.offers.rate}%`}
              sub={`${r.offers.accepted} accepted · ${r.offers.declined} declined`}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Where candidates came from" padded={false}>
              <Table
                rows={r.sources}
                rowKey={(s) => s.source}
                empty="No candidates"
                columns={[
                  { key: "source", title: "Source", render: (s) => SOURCE_LABELS[s.source] || s.source },
                  { key: "candidates", title: "Candidates", align: "right", render: (s) => s.candidates },
                  { key: "hired", title: "Hired", align: "right", render: (s) => s.hired },
                  {
                    key: "rate",
                    title: "Hire rate",
                    align: "right",
                    render: (s) => `${Math.round((s.hired / s.candidates) * 100)}%`,
                  },
                ]}
              />
            </Card>
            <Card title="People who left" padded={false}>
              <Table
                rows={r.exits}
                rowKey={(e) => e.month}
                empty="Nobody left in this period"
                columns={[
                  { key: "month", title: "Month", render: (e) => monthName(e.month) },
                  ...EXIT_TYPES.filter((t) => r.exits.some((e) => e[t])).map((t) => ({
                    key: t,
                    title: EXIT_TYPE_LABELS[t].replace(/ \(.*\)/, ""),
                    align: "right",
                    render: (e) => e[t] || 0,
                  })),
                  { key: "total", title: "Total", align: "right", render: (e) => <b>{e.total}</b> },
                ]}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

export default Report;
