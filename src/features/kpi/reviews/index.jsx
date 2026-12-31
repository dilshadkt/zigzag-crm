import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState, ErrorState, Spinner, StatusBadge, Table, inputCls } from "../../accounts/components/ui";
import { useReviewScore, useReviews } from "../api";
import { Box, MonthPicker } from "../components";
import { REVIEW_STATUS, shiftMonth, thisMonth } from "../utils";
import ReviewDrawer from "./ReviewDrawer";

// Each score is worked out from the month's records, so the rows fill in one by one
const Score = ({ person, month }) => {
  const locked = person.status === "locked";
  const { data, isLoading, isError } = useReviewScore(person._id, month, !locked);
  if (locked) return <b className="text-slate-900">{person.finalScore}</b>;
  if (isLoading) return <span className="text-xs text-slate-400">…</span>;
  if (isError || !data) return "–";
  return (
    <>
      <b className={data.score === null ? "text-slate-500" : "text-slate-900"}>{data.score ?? data.provisional ?? "–"}</b>
      {data.pending > 0 && <span className="block text-[11px] text-amber-700">{data.pending} pending</span>}
    </>
  );
};

const Reviews = () => {
  const [params] = useSearchParams();
  const asked = params.get("month");
  const [month, setMonth] = useState(/^\d{4}-\d{2}$/.test(asked || "") && asked <= thisMonth() ? asked : shiftMonth(thisMonth(), -1));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(null);
  const { data, isLoading, isError, error, refetch } = useReviews(month);
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const count = (...s) => data.people.filter((p) => s.includes(p.status)).length;
  const rows = data.people.filter((p) => (!status || p.status === status) && `${p.name} ${p.position} ${p.department}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <MonthPicker value={month} onChange={setMonth} />
        <input className={`${inputCls} flex-1 min-w-[160px]`} placeholder="Search a person" aria-label="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={`${inputCls} !w-auto`} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{Object.entries(REVIEW_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Box label="Employees" value={data.people.length} />
        <Box label="To review" value={count("open")} tone={data.over && count("open") ? "text-amber-600" : undefined} sub={data.over ? undefined : "After the month ends"} />
        <Box label="Being checked" value={count("submitted", "calibrated")} />
        <Box label="Locked" value={count("locked")} />
      </div>
      <Table rows={rows} onRowClick={(p) => setOpen(p._id)} empty={<EmptyState title="Nobody here" text="People appear once they have an approved KPI template for this month." />} columns={[
        { key: "name", title: "Employee", render: (p) => <><b className="font-semibold text-slate-800">{p.name}</b><span className="block text-xs text-slate-500">{[p.position, p.department].filter(Boolean).join(" · ")}</span></> },
        { key: "templates", title: "Templates", render: (p) => <span className="text-xs text-slate-600">{p.templates.map((t) => `${t.name} ${t.percent}%`).join(", ")}</span> },
        { key: "score", title: "Score", align: "right", render: (p) => <Score person={p} month={month} /> },
        { key: "status", title: "Status", render: (p) => <span className="flex flex-wrap gap-1"><StatusBadge status={p.status} map={REVIEW_STATUS} />{p.appeal && <StatusBadge status="a" map={{ a: { label: "Appeal", cls: "bg-red-50 text-red-600" } }} />}{p.adjustments > 0 && <StatusBadge status="b" map={{ b: { label: `${p.adjustments} adjustment${p.adjustments === 1 ? "" : "s"} waiting`, cls: "bg-amber-50 text-amber-700" } }} />}</span> },
      ]} />
      {data.withoutTemplates.length > 0 && <details className="mt-4 text-xs text-slate-600"><summary className="cursor-pointer font-semibold">{data.withoutTemplates.length} employees without a KPI template</summary><p className="mt-2">{data.withoutTemplates.map((p) => p.name).join(", ")}</p></details>}
      {open && <ReviewDrawer key={`${open}-${month}`} employee={open} month={month} onClose={() => setOpen(null)} />}
    </div>
  );
};

export default Reviews;
