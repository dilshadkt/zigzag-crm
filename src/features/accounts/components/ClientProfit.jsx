import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FiDownload } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useClientProfit, useDirectShared } from "../hooks/useAccounts";
import { divisionLabel, downloadCsv, fmtMoney, monthLabel } from "../utils/format";
import { DivisionBadge } from "./Division";
import { Card, Drawer, ErrorState, Spinner, StatCard, Table, btnGhost } from "./ui";

const signed = (n) => (n < 0 ? "text-red-600" : "text-emerald-600");
const marginText = (m) => (m === null ? "—" : `${m}%`);
const list = (months) => months.map((m) => monthLabel(m.month)).join(", ");

const LINES = [
  ["directExpenses", "Direct expenses"],
  ["directStaff", "Direct staff"],
  ["sharedStaff", "Shared staff"],
  ["common", "Common office expenses"],
];

/** Client by client: revenue, the four costs and what is left. */
export const ClientTable = ({ clients, totals, symbol, fileName }) => {
  const { permissions } = useAccountsContext();
  const [open, setOpen] = useState(null);
  const link = open?.project ? `/accounts/clients/${open.project}` : open?.accountClient ? `/accounts/account-clients/${open.accountClient}` : null;
  const money = (r, key, cls = "text-slate-600") => <span className={cls}>{fmtMoney(r[key], symbol)}</span>;
  return (
    <>
      <Card
        title="Profit by client"
        subtitle="Revenue less direct expenses, direct staff, shared staff and common office expenses"
        padded={false}
        actions={
          <button className={btnGhost} onClick={() => downloadCsv(fileName, [
            ["Client", "Business unit", "Revenue", "Direct expenses", "Direct staff cost", "Shared staff cost", "Common office expense", "Total cost", "Net profit", "Profit %", "Hours"],
            ...[...clients, { ...totals, name: "Total", unit: null }].map((c) => [c.name, c.unit ? divisionLabel(c.unit) : "", c.revenue, c.directExpenses, c.directStaff, c.sharedStaff, c.common, c.totalCost, c.profit, c.margin ?? "", c.hours ?? ""]),
          ])}>
            <FiDownload /> Export CSV
          </button>
        }
      >
        <Table
          rows={clients.length ? [...clients, { ...totals, key: "total", name: "Total", unit: null }] : []}
          rowKey={(r) => `${r.unit}|${r.key}`}
          rowClassName={(r) => (r.key === "total" ? "bg-slate-50 font-bold" : r.key === "unallocated" ? "bg-amber-50" : "")}
          onRowClick={(r) => r.key !== "total" && setOpen(r)}
          empty={<p className="p-8 text-center text-sm text-slate-400">No client activity in this period.</p>}
          columns={[
            { key: "n", title: "Client", render: (r) => <span className="font-semibold text-slate-800">{r.name}</span> },
            { key: "u", title: "Unit", render: (r) => r.unit && <DivisionBadge value={r.unit} /> },
            { key: "r", title: "Revenue", align: "right", render: (r) => money(r, "revenue", "") },
            { key: "de", title: "Direct expenses", align: "right", render: (r) => money(r, "directExpenses") },
            { key: "ds", title: "Direct staff", align: "right", render: (r) => money(r, "directStaff") },
            { key: "ss", title: "Shared staff", align: "right", render: (r) => money(r, "sharedStaff") },
            { key: "co", title: "Common", align: "right", render: (r) => money(r, "common") },
            { key: "tc", title: "Total cost", align: "right", render: (r) => money(r, "totalCost", "font-semibold") },
            { key: "p", title: "Net profit", align: "right", render: (r) => <span className={`font-semibold ${signed(r.profit)}`}>{fmtMoney(r.profit, symbol)}</span> },
            { key: "m", title: "Profit %", align: "right", render: (r) => marginText(r.margin) },
          ]}
        />
      </Card>
      <Drawer isOpen={!!open} onClose={() => setOpen(null)} title={open?.name} subtitle={open && `${divisionLabel(open.unit)}${open.hours ? ` · ${open.hours} hours recorded` : ""}`}>
        {open && (
          <div className="space-y-5">
            <table className="w-full text-sm" aria-label="How this profit is worked out">
              <tbody>
                <tr><th scope="row" className="py-2 text-left font-bold text-slate-800">Revenue</th><td className="py-2 text-right tabular-nums font-bold">{fmtMoney(open.revenue, symbol)}</td></tr>
                {LINES.map(([key, label]) => (
                  <tr key={key} className="border-t border-slate-100"><th scope="row" className="py-2 text-left font-normal text-slate-600">− {label}</th><td className="py-2 text-right tabular-nums text-slate-600">{fmtMoney(open[key], symbol)}</td></tr>
                ))}
                <tr className="border-t border-slate-200"><th scope="row" className="py-2 text-left font-bold text-slate-800">Net profit</th><td className={`py-2 text-right tabular-nums font-bold ${signed(open.profit)}`}>{fmtMoney(open.profit, symbol)} {open.margin !== null && `(${open.margin}%)`}</td></tr>
              </tbody>
            </table>
            {open.team.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-slate-800">Who worked on it</h4>
                <ul className="divide-y divide-slate-100">
                  {open.team.map((p) => (
                    <li key={p.user} className="py-2 flex justify-between text-sm"><span className="text-slate-700">{p.name}</span><span className="text-slate-500 tabular-nums">{p.hours} hrs{p.cost !== undefined && ` · ${fmtMoney(p.cost, symbol)}`}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {link && permissions.partiesView && <Link to={link} className="inline-block text-sm font-semibold text-[#3F8CFF] hover:underline">Open this client</Link>}
          </div>
        )}
      </Drawer>
    </>
  );
};

/** What may be missing or odd in the months shown. */
const MonthNotes = ({ months }) => {
  const draft = months.filter((m) => m.payroll === "draft");
  const none = months.filter((m) => !m.payroll);
  const unallocated = months.filter((m) => m.unallocated);
  const longLogs = months.filter((m) => m.longLogs > 0 && m.status !== "approved");
  const notes = [
    draft.length && `Payroll is not approved yet for ${list(draft)}, so those salaries are missing and profit looks higher than it is.`,
    none.length && `There is no payroll for ${list(none)}. Only salaries entered as expenses are counted.`,
    unallocated.length && `No client work was recorded in ${list(unallocated)}, so shared costs could not be divided between clients.`,
    longLogs.length && `Some time entries in ${list(longLogs)} are over 12 hours, probably timers left running. Check them in Cost allocation.`,
  ].filter(Boolean);
  if (!notes.length) return null;
  return <ul className="space-y-1 text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">{notes.map((n) => <li key={n}>{n}</li>)}</ul>;
};

const Months = ({ months }) => {
  const approved = months.filter((m) => m.status === "approved").length;
  return (
    <p className="text-xs text-slate-500">
      Counted by whole month: {months.length === 1 ? monthLabel(months[0].month, true) : `${monthLabel(months[0].month, true)} to ${monthLabel(months[months.length - 1].month, true)}`}.{" "}
      {approved === months.length ? "Approved figures." : approved ? `${approved} of ${months.length} months are approved; the others can still change.` : "Not approved yet, so the figures can still change."}
    </p>
  );
};

const Body = ({ q, children }) => {
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  if (!q.data.months.length) return <p className="p-8 text-center text-sm text-slate-400">This period has not started yet.</p>;
  return (
    <div className="space-y-4">
      <Months months={q.data.months} />
      <MonthNotes months={q.data.months} />
      {children(q.data)}
    </div>
  );
};

export const ClientProfit = ({ range, division, symbol }) => {
  const q = useClientProfit({ ...range, division });
  return (
    <Body q={q}>
      {(d) => (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Revenue" value={fmtMoney(d.totals.revenue, symbol)} sub="before tax" />
            <StatCard label="Direct costs" value={fmtMoney(d.totals.directExpenses + d.totals.directStaff, symbol)} sub="expenses and staff on client work" />
            <StatCard label="Shared costs" value={fmtMoney(d.totals.sharedStaff + d.totals.common, symbol)} sub="other salaries and office expenses" />
            <StatCard label="Net profit" value={fmtMoney(d.totals.profit, symbol)} tone={d.totals.profit >= 0 ? "good" : "bad"} sub={d.totals.margin === null ? undefined : `${d.totals.margin}% of revenue`} />
          </div>
          <ClientTable clients={d.clients} totals={d.totals} symbol={symbol} fileName="client-profitability.csv" />
          <p className="text-xs text-slate-500">
            Direct staff is the time each person recorded on a client&apos;s tasks, at their salary cost per hour. The rest of the agency&apos;s salaries and its common expenses (with depreciation) are divided by the hours recorded for each client. A client with no recorded time carries none of them. Before other income, the total agrees with Profit &amp; loss for the same whole months.
          </p>
        </>
      )}
    </Body>
  );
};

export const DirectShared = ({ range, division, symbol }) => {
  const q = useDirectShared({ ...range, division });
  return (
    <Body q={q}>
      {(d) => (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Direct expenses" value={fmtMoney(d.totals.direct, symbol)} sub="charged to a client" />
            <StatCard label="Common expenses" value={fmtMoney(d.totals.common, symbol)} sub="no client on them" />
            <StatCard label="Direct staff" value={fmtMoney(d.staff.direct, symbol)} />
            <StatCard label="Shared staff" value={fmtMoney(d.staff.shared, symbol)} />
          </div>
          <Card
            title="Direct and common expenses"
            subtitle="By category, before tax"
            padded={false}
            actions={<button className={btnGhost} onClick={() => downloadCsv("direct-vs-shared-expenses.csv", [["Category", "Business unit", "Direct", "Common", "Total"], ...d.rows.map((r) => [r.category, divisionLabel(r.unit), r.direct, r.common, r.total]), ["Total", "", d.totals.direct, d.totals.common, d.totals.total]])}><FiDownload /> Export CSV</button>}
          >
            <Table
              rows={d.rows}
              rowKey={(r) => `${r.unit}|${r.category}`}
              dense
              empty={<p className="p-6 text-center text-sm text-slate-400">No expenses in this period.</p>}
              columns={[
                { key: "c", title: "Category", render: (r) => r.category },
                { key: "u", title: "Unit", render: (r) => <DivisionBadge value={r.unit} /> },
                { key: "d", title: "Direct", align: "right", render: (r) => fmtMoney(r.direct, symbol) },
                { key: "s", title: "Common", align: "right", render: (r) => fmtMoney(r.common, symbol) },
                { key: "t", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
              ]}
            />
          </Card>
          <p className="text-xs text-slate-500">An expense is direct when a client is chosen on it. To move one, open it in Expenses and set or clear its client; nothing is entered twice.</p>
        </>
      )}
    </Body>
  );
};
