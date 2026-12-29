import React, { useState } from "react";
import { FiDownload, FiPrinter } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { downloadCsv } from "../accounts/utils/format";
import { Card, ErrorState, SegmentedTabs, Spinner, StatCard, Table, btnSmall, inputCls } from "../accounts/components/ui";
import { useSummary } from "./api";
import { addDays, dayText, minutesText, printTable } from "./utils";

const COLUMNS = [
  ["reports", "Reports"],
  ["missing", "Not sent"],
  ["late", "Late"],
  ["done", "Done"],
  ["unfinished", "Unfinished"],
  ["repeated", "Repeated"],
  ["waiting", "To decide"],
  ["escalated", "With mgmt"],
  ["actions", "Actions"],
];

// Weeks start on Monday
const periods = (today) => {
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const month = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = addDays(month, -1);
  return {
    week: { label: "This week", from: monday, to: today },
    lastWeek: { label: "Last week", from: addDays(monday, -7), to: addDays(monday, -1) },
    month: { label: "This month", from: month, to: today },
    lastMonth: { label: "Last month", from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
  };
};

/** Totals of a week or month for the department and management review, from the daily reports. */
const Summary = ({ today, onOpen }) => {
  const list = periods(today);
  const [period, setPeriod] = useState("week");
  const [department, setDepartment] = useState("");
  const { from, to } = list[period];
  const { data, isLoading, isError, error, refetch } = useSummary({ from, to, ...(department ? { department } : {}) });
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;

  const sum = (key) => data.people.reduce((total, p) => total + p[key], 0);
  const causes = Object.entries(data.byCause).sort((a, b) => b[1] - a[1]);
  const most = causes[0]?.[1] || 1;
  const table = [["Employee", "Department", ...COLUMNS.map(([, label]) => label), "Hours worked"], ...data.people.map((p) => [p.name, p.departmentName, ...COLUMNS.map(([key]) => p[key]), Math.round(p.workedMinutes / 6) / 10])];
  const title = `Daily report summary ${data.from} to ${data.to}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedTabs tabs={Object.entries(list).map(([value, { label }]) => ({ value, label }))} value={period} onChange={setPeriod} />
        <select className={`${inputCls} !w-auto`} aria-label="Department" value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">All departments</option>
          {data.departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
        <span className="text-xs text-slate-500">{dayText(data.from)} to {dayText(data.to)}</span>
        <span className="ml-auto flex gap-2">
          <button className={btnSmall} onClick={() => downloadCsv(`${title}.csv`, table)}><FiDownload /> CSV</button>
          <button className={btnSmall} onClick={() => printTable(title, "", table) || toast.error("Allow pop-ups to print")}><FiPrinter /> Print / PDF</button>
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Reports sent" value={sum("reports")} sub={`${sum("missing")} not sent, ${sum("late")} late`} />
        <StatCard label="Tasks done" value={sum("done")} sub={sum("workedMinutes") > 0 ? `${minutesText(sum("workedMinutes"))} at work` : ""} />
        <StatCard label="Unfinished tasks" value={Object.values(data.byCause).reduce((a, b) => a + b, 0)} sub={`${sum("waiting")} answers still to give`} tone={sum("waiting") ? "warn" : "default"} />
        <StatCard label="Actions open" value={sum("actions")} sub={`${sum("overdueActions")} past their date`} tone={sum("overdueActions") ? "bad" : "default"} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Why work was not finished">
          {causes.length === 0 && <p className="text-sm text-slate-500">Nothing was left unfinished.</p>}
          <ul className="space-y-2">
            {causes.map(([key, n]) => (
              <li key={key} className="text-sm text-slate-700">
                <span className="flex justify-between gap-3"><span>{data.causes[key]}</span><span className="font-semibold tabular-nums">{n}</span></span>
                <span className="block h-1.5 mt-1 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#3F8CFF]" style={{ width: `${(n / most) * 100}%` }} /></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Unfinished on 3 days or more">
          {data.blockers.length === 0 && <p className="text-sm text-slate-500">None.</p>}
          <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {data.blockers.map((b) => (
              <li key={b._id}>
                <button type="button" className="w-full py-2 text-left hover:bg-slate-50" onClick={() => onOpen(b.reportId)}>
                  <span className="block text-sm font-semibold text-slate-800 break-words">{b.title}</span>
                  <span className="block text-xs text-slate-500">{[b.projectName, b.people.join(", "), `${b.repeatDays} days`, data.causes[b.cause]].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      {data.otherWork && (data.otherWork.approved > 0 || data.otherWork.pending > 0) && (
        <p className="text-sm text-slate-700">
          Other work: {[`${data.otherWork.approved} approved${data.otherWork.approvedMinutes ? ` (${minutesText(data.otherWork.approvedMinutes)})` : ""}`, data.otherWork.pending > 0 && `${data.otherWork.pending} waiting for approval`].filter(Boolean).join(", ")}
        </p>
      )}
      <Card title="By person" padded={false}>
        <Table
          dense
          rows={data.people}
          empty={<p className="px-4 py-6 text-sm text-slate-500">Nobody to show.</p>}
          columns={[
            { key: "name", title: "Employee", render: (p) => <span className="block min-w-[120px] font-semibold text-slate-800">{p.name}<span className="block text-[11px] font-normal text-slate-500">{p.departmentName}</span></span> },
            ...COLUMNS.map(([key, label]) => ({ key, title: label, align: "right", render: (p) => (p[key] ? p[key] : <span className="text-slate-300">0</span>) })),
          ]}
        />
      </Card>
    </div>
  );
};

export default Summary;
