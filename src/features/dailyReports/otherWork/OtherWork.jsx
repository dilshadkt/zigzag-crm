import React, { useState } from "react";
import { FiBriefcase, FiPlus } from "react-icons/fi";
import { Card, EmptyState, ErrorState, Pagination, SegmentedTabs, Spinner, StatCard, StatusBadge, Table, btnPrimary } from "../../accounts/components/ui";
import { dayText, minutesText } from "../utils";
import OtherWorkForm from "./OtherWorkForm";
import { useCash, useMyOtherWork, useOtherToReview } from "./api";
import { OTHER_STATUS, categoryText, place } from "./utils";

export const OtherWorkRow = ({ work, person, repeat, onOpen }) => (
  <li>
    <button type="button" className="w-full flex items-start justify-between gap-3 border border-slate-100 rounded-2xl p-4 text-left hover:border-[#3F8CFF]/40" onClick={() => onOpen(work._id)}>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-slate-800 break-words">{work.title}</span>
        <span className="block text-xs text-slate-500 mt-0.5 break-words">{[person && work.employeeName, dayText(work.day), place(work), categoryText(work), minutesText(work.approvedMinutes ?? work.minutes)].filter(Boolean).join(" · ")}</span>
        {repeat && <span className="block text-xs font-semibold text-amber-700 mt-0.5">Looks like another entry of that day</span>}
        {work.reviewNote && ["clarify", "rejected"].includes(work.status) && <span className="block text-xs text-slate-700 mt-1 break-words">{work.reviewerName}: {work.reviewNote}</span>}
      </span>
      <StatusBadge status={work.status} map={OTHER_STATUS} />
    </button>
  </li>
);

const List = ({ query, empty, page, onPage, ...row }) => {
  const { data, isLoading, isError, error, refetch } = query;
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.rows.length) return <EmptyState icon={FiBriefcase} {...empty} />;
  return (
    <>
      <ul className="space-y-2">{data.rows.map((w) => <OtherWorkRow key={w._id} work={w} repeat={data.duplicates?.includes(w._id)} {...row} />)}</ul>
      <Pagination page={page} pages={data.pages} total={data.total} onPage={onPage} />
    </>
  );
};

const Mine = ({ onOpen }) => {
  const [page, setPage] = useState(1);
  return <List query={useMyOtherWork(page)} page={page} onPage={setPage} onOpen={onOpen} empty={{ title: "Nothing added yet", text: "Did you do something that is not in your tasks, like a visit or setting up a room? Add it here. You get the points for the day you did it once your head approves." }} />;
};

const Review = ({ onOpen }) => {
  const [status, setStatus] = useState("waiting");
  const [page, setPage] = useState(1);
  const query = useOtherToReview({ status, page });
  const t = query.data?.totals;
  return (
    <div className="space-y-4">
      {t && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="To approve" value={t.pending} sub={t.pending ? minutesText(t.pendingMinutes) : ""} tone={t.pending ? "warn" : "default"} />
          <StatCard label="Without a category" value={t.uncategorised} sub="You choose it" />
          <StatCard label="Maybe entered twice" value={t.duplicates} tone={t.duplicates ? "warn" : "default"} />
          <StatCard label="Approved, last 30 days" value={t.approved} sub={t.approved ? minutesText(t.approvedMinutes) : ""} />
        </div>
      )}
      <SegmentedTabs tabs={[{ value: "waiting", label: "To approve" }, { value: "approved", label: "Approved" }, { value: "closed", label: "Not approved or linked" }]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <List query={query} page={page} onPage={setPage} onOpen={onOpen} person empty={{ title: "Nothing here" }} />
      {query.data?.departments.length > 1 && (
        <Card title="By department, last 30 days" padded={false}>
          <Table dense rows={query.data.departments} rowKey={(d) => d.name} columns={[
            { key: "name", title: "Department", render: (d) => d.name },
            { key: "pending", title: "To approve", align: "right", render: (d) => d.pending },
            { key: "approved", title: "Approved", align: "right", render: (d) => d.approved },
            { key: "time", title: "Time", align: "right", render: (d) => minutesText(d.approvedMinutes) || "0m" },
          ]} />
        </Card>
      )}
    </div>
  );
};

const Cash = ({ onOpen }) => {
  const [done, setDone] = useState(false);
  const [page, setPage] = useState(1);
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Money staff collected on visits. Check that it is in Accounts, then confirm it here.</p>
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={done} onChange={(e) => { setDone(e.target.checked); setPage(1); }} /> Show confirmed ones</label>
      <List query={useCash({ page, ...(done ? { done: 1 } : {}) })} page={page} onPage={setPage} onOpen={onOpen} person empty={{ title: done ? "Nothing confirmed yet" : "Nothing to confirm" }} />
    </div>
  );
};

/** Work that was not in the CRM: my own, what I approve, and collected money for Accounts. */
const OtherWork = ({ waiting, isEmployee, onOpen }) => {
  const [adding, setAdding] = useState(false);
  const tabs = [
    waiting.approves && { value: "review", label: "To approve", count: waiting.otherToReview || undefined },
    isEmployee && { value: "mine", label: "Mine", count: waiting.otherAsked || undefined },
    waiting.cashier && { value: "cash", label: "Collected money", count: waiting.cashOpen || undefined },
  ].filter(Boolean);
  const [tab, setTab] = useState(waiting.otherAsked ? "mine" : waiting.otherToReview ? "review" : waiting.cashOpen ? "cash" : isEmployee ? "mine" : tabs[0]?.value);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {tabs.length > 1 ? <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} /> : <span />}
        {isEmployee && <button type="button" className={btnPrimary} onClick={() => setAdding(true)}><FiPlus /> Add other work</button>}
      </div>
      {tab === "mine" && <Mine onOpen={onOpen} />}
      {tab === "review" && <Review onOpen={onOpen} />}
      {tab === "cash" && <Cash onOpen={onOpen} />}
      <OtherWorkForm day={adding ? waiting.today : null} onClose={() => setAdding(false)} />
    </div>
  );
};

export default OtherWork;
