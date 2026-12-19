import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiFileText, FiPlus } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useDashboard, useTrend } from "../hooks/useAccounts";
import { MAX_CHART_MONTHS, chartPresets, fmtCompact, fmtDate, fmtMoney, methodLabel, monthLabel, monthsInRange, rangePresets } from "../utils/format";
import { Card, DateRangeFilter, ErrorState, PageHeader, Spinner, StatCard, btnGhost, btnPrimary } from "../components/ui";
import SalaryWarning from "../components/SalaryWarning";
import { DivisionFilter } from "../components/Division";

// Categorical slots 1-3 of the reference palette (light), validated as adjacent pairs.
// Sales is one stack in three blues/greys (paid, unpaid, draft); expenses stay orange beside it
const C = { revenue: "#2a78d6", expenses: "#eb6834", profit: "#0b0b0b", paid: "#2a78d6", unpaid: "#8dbaf0", draft: "#94a3b8", axis: "#64748b", grid: "#e2e8f0" };
const SALES_STACK = [
  { key: "salesPaid", name: "Paid", color: C.paid },
  { key: "salesUnpaid", name: "Unpaid", color: C.unpaid },
  { key: "salesDraft", name: "Draft (not sent)", color: C.draft },
];

const TrendTooltip = ({ active, payload, label, symbol, payrollVisible }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const split = row.salesPaid !== undefined;
  const salesTotal = split ? row.salesPaid + row.salesUnpaid + (row.salesDraft || 0) : row.revenue;
  const line = (name, value, color, strong) => (
    <p className="flex items-center justify-between gap-4 text-slate-600">
      <span className="flex items-center gap-1.5">{color && <span className="w-2 h-2 rounded-sm" style={{ background: color }} />}{name}</span>
      <span className={`tabular-nums text-slate-800 ${strong ? "font-bold" : "font-semibold"}`}>{fmtMoney(value, symbol)}</span>
    </p>
  );
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs min-w-[190px]">
      <p className="font-bold text-slate-800 mb-1">{monthLabel(label, true)}</p>
      {split ? (
        <>
          {SALES_STACK.map((r) => (row[r.key] > 0 || r.key !== "salesDraft") && line(r.name, row[r.key] || 0, r.color))}
          <div className="border-t border-slate-100 mt-1 pt-1">{line("Total sales (with tax)", salesTotal, null, true)}</div>
        </>
      ) : (
        line("Sales", row.revenue, C.revenue)
      )}
      <div className="border-t border-slate-100 mt-1 pt-1">
        {row.otherIncome > 0 && line("Other income", row.otherIncome, null)}
        {line("Expenses", row.expenses, C.expenses)}
        {payrollVisible && line("Profit", row.profit, C.profit)}
      </div>
      {row.salesDraft > 0 && <p className="text-slate-400 mt-1">{row.draftCount} draft bill{row.draftCount === 1 ? "" : "s"} not in profit until sent</p>}
      {row.fees > 0 && <p className="text-slate-400">Paid includes {fmtMoney(row.fees, symbol)} course fees</p>}
    </div>
  );
};

const BarList = ({ rows, valueKey, labelKey, symbol, color = C.revenue, onClick }) => {
  const max = Math.max(...rows.map((r) => r[valueKey]), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r[labelKey]} className={onClick ? "cursor-pointer" : ""} onClick={() => onClick?.(r)}>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-700 truncate pr-2">{r[labelKey] || "Unknown"}</span>
            <span className="font-semibold text-slate-800 tabular-nums">{fmtMoney(r[valueKey], symbol)}</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${Math.max((r[valueKey] / max) * 100, 2)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

const AGING = [
  { key: "current", label: "Not yet due" },
  { key: "d1_30", label: "1–30 days late" },
  { key: "d31_60", label: "31–60 days late" },
  { key: "d61_90", label: "61–90 days late" },
  { key: "d90plus", label: "Over 90 days late" },
];

/** Sales, expenses and profit month by month, for a period of its own (the cards above keep theirs). */
const TrendChart = ({ division, fyStartMonth, symbol }) => {
  const presets = useMemo(() => chartPresets(fyStartMonth), [fyStartMonth]);
  const [range, setRange] = useState({ from: presets[0].from, to: presets[0].to });
  const months = monthsInRange(range);
  const problem = !range.from || !range.to
    ? "Pick both dates."
    : range.from > range.to
      ? "The start date is after the end date."
      : months > MAX_CHART_MONTHS
        ? `Pick a period of up to ${MAX_CHART_MONTHS} months.`
        : null;
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useTrend({ ...range, division }, !problem);

  const trend = data?.trend || [];
  const payrollVisible = data?.payrollVisible;
  const active = presets.find((p) => p.from === range.from && p.to === range.to);
  const title = active ? active.label : "Custom period";
  // Older API builds do not send the paid/unpaid split: draw plain sales rather than zeros
  const hasSalesSplit = trend.some((m) => m.salesPaid !== undefined);
  const salesTotal = trend.reduce((s, m) => s + (m.salesPaid || 0) + (m.salesUnpaid || 0) + (m.salesDraft || 0), 0);
  const subtitle = problem
    ? ""
    : hasSalesSplit
      ? `${fmtDate(range.from)} – ${fmtDate(range.to)} · Sales by month billed, with tax · ${fmtMoney(salesTotal, symbol)} in total${payrollVisible ? " · Profit = Sales − Expenses" : ""}`
      : `${fmtDate(range.from)} – ${fmtDate(range.to)}${payrollVisible ? " · Profit = Sales − Expenses" : " · Sales and expenses without salaries"}`;

  return (
    <Card title={title} subtitle={subtitle} className="mb-4">
      <div className="mb-3"><DateRangeFilter value={range} onChange={setRange} fyStartMonth={fyStartMonth} presets={presets} /></div>
      {problem ? (
        <p className="h-72 flex items-center justify-center text-sm text-slate-400">{problem}</p>
      ) : isLoading ? (
        <div className="h-72"><Spinner /></div>
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className={`h-72 -ml-2 transition-opacity ${isPlaceholderData ? "opacity-50" : ""}`} role="img" aria-label="Monthly sales split into paid, unpaid and draft, with expenses and profit, for the chosen period">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} tick={{ fill: C.axis, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={8} />
              <YAxis tickFormatter={(v) => fmtCompact(v, symbol)} tick={{ fill: C.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
              <Tooltip content={<TrendTooltip symbol={symbol} payrollVisible={payrollVisible} />} cursor={{ fill: "#f1f5f9" }} />
              <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
              {hasSalesSplit ? (
                SALES_STACK.map((seg, i) => (
                  <Bar key={seg.key} dataKey={seg.key} name={seg.name} stackId="sales" fill={seg.color} maxBarSize={trend.length <= 3 ? 48 : 18}>
                    {/* Round the top only on the highest segment that has something in it */}
                    {trend.map((m) => {
                      const isTop = SALES_STACK.slice(i + 1).every((s2) => !(m[s2.key] > 0));
                      return <Cell key={m.month} radius={isTop ? [4, 4, 0, 0] : [0, 0, 0, 0]} />;
                    })}
                  </Bar>
                ))
              ) : (
                <Bar dataKey="revenue" name="Sales" fill={C.revenue} radius={[4, 4, 0, 0]} maxBarSize={trend.length <= 3 ? 48 : 18} />
              )}
              <Bar dataKey="expenses" name="Expenses" stackId="expenses" fill={C.expenses} radius={[4, 4, 0, 0]} maxBarSize={trend.length <= 3 ? 48 : 18} />
              {payrollVisible && <Line type="monotone" dataKey="profit" name="Profit" stroke={C.profit} strokeWidth={2} dot={{ r: 3, strokeWidth: 2, stroke: "#fff", fill: C.profit }} activeDot={{ r: 5 }} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
};

const Overview = () => {
  const navigate = useNavigate();
  const { permissions, settings, symbol } = useAccountsContext();
  const presets = useMemo(() => rangePresets(settings?.financialYearStartMonth || 4), [settings]);
  const [range, setRange] = useState({ from: presets[0].from, to: presets[0].to });
  const [division, setDivision] = useState("");
  const { data, isLoading, isError, error, refetch } = useDashboard({ ...range, division });

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;

  const { kpis, aging, topClients, expensesByCategory, dueSoon, recentPayments, proposals, payrollVisible, salaryWarning } = data;
  const agingRows = AGING.map((a) => ({ label: a.label, value: aging[a.key] })).filter((a) => a.value > 0);
  // What the expense total is made of, naming only the parts that are not zero
  const includes = [
    kpis.payroll ? `${fmtMoney(kpis.payroll, symbol)} salaries` : null,
    kpis.purchases ? `${fmtMoney(kpis.purchases, symbol)} purchases` : null,
    kpis.depreciation ? `${fmtMoney(kpis.depreciation, symbol)} depreciation` : null,
  ].filter(Boolean).join(", ");

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle="How the business is doing."
        actions={
          <>
            {permissions.expensesCreate && <button className={btnGhost} onClick={() => navigate("/accounts/expenses")}><FiPlus /> Expense</button>}
            {permissions.proposalsCreate && <button className={btnGhost} onClick={() => navigate("/accounts/proposals/new")}><FiPlus /> Proposal</button>}
            {permissions.invoicesCreate && <button className={btnPrimary} onClick={() => navigate("/accounts/invoices/new")}><FiPlus /> Invoice</button>}
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <DateRangeFilter value={range} onChange={setRange} fyStartMonth={settings?.financialYearStartMonth} />
        <DivisionFilter value={division} onChange={setDivision} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Sales" value={fmtMoney(kpis.revenue, symbol)} sub={kpis.fees ? `includes ${fmtMoney(kpis.fees, symbol)} course fees` : "invoiced, before tax"} />
        <StatCard label={payrollVisible ? "Expenses" : "Expenses without salaries"} value={fmtMoney(kpis.expenses, symbol)} sub={includes ? `includes ${includes}` : undefined} />
        {payrollVisible ? (
          <StatCard label="Profit" value={fmtMoney(kpis.profit, symbol)} tone={kpis.profit >= 0 ? "good" : "bad"} sub={kpis.otherIncome ? `Sales + ${fmtMoney(kpis.otherIncome, symbol)} other income − Expenses` : "Sales − Expenses"} />
        ) : (
          <StatCard label="Profit" value="—" sub="needs payroll or reports access" />
        )}
        <StatCard label="Collected" value={fmtMoney(kpis.collected, symbol)} tone="good" sub="payments received" />
        <StatCard label="Outstanding" value={fmtMoney(kpis.outstanding, symbol)} sub={`${kpis.outstandingCount} unpaid invoice${kpis.outstandingCount === 1 ? "" : "s"}`} onClick={() => navigate("/accounts/invoices?status=unpaid")} />
        <StatCard label="Overdue" value={fmtMoney(kpis.overdue, symbol)} tone={kpis.overdueCount ? "bad" : "default"} sub={`${kpis.overdueCount} late`} onClick={() => navigate("/accounts/invoices?status=overdue")} />
        <StatCard label="Proposals open" value={fmtMoney(proposals.value, symbol)} sub={`${proposals.open} waiting for an answer`} onClick={() => navigate("/accounts/proposals")} />
        <StatCard label="Invoiced (with tax)" value={fmtMoney(kpis.invoiced, symbol)} />
      </div>

      <SalaryWarning warning={salaryWarning} symbol={symbol} />

      <TrendChart division={division} fyStartMonth={settings?.financialYearStartMonth || 4} symbol={symbol} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Card title="Money owed to you" subtitle={`${fmtMoney(kpis.outstanding, symbol)} outstanding`}>
          {agingRows.length ? (
            <BarList rows={agingRows} labelKey="label" valueKey="value" symbol={symbol} />
          ) : (
            <p className="text-sm text-slate-400 py-6 text-center">Nothing outstanding.</p>
          )}
        </Card>
        <Card title="Top clients" subtitle="By revenue in this period">
          {topClients.length ? (
            <BarList rows={topClients} labelKey="name" valueKey="revenue" symbol={symbol} onClick={permissions.partiesView ? (r) => r.project && navigate(`/accounts/clients/${r.project}`) : undefined} />
          ) : (
            <p className="text-sm text-slate-400 py-6 text-center">No invoices in this period.</p>
          )}
        </Card>
        <Card title="Where the money goes" subtitle="Expenses by category">
          {expensesByCategory.length ? (
            <BarList rows={expensesByCategory} labelKey="category" valueKey="total" symbol={symbol} color={C.expenses} />
          ) : (
            <p className="text-sm text-slate-400 py-6 text-center">No expenses in this period.</p>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Next to collect" padded={false}>
          {dueSoon.length ? (
            <ul className="divide-y divide-slate-50">
              {dueSoon.map((i) => (
                <li key={i._id} onClick={permissions.invoicesView ? () => navigate(`/accounts/invoices/${i._id}`) : undefined} className={`px-5 py-3 flex items-center justify-between gap-3 ${permissions.invoicesView ? "cursor-pointer hover:bg-slate-50/70" : ""}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{i.client?.name}</p>
                    <p className="text-xs text-slate-400">{i.number} · due {fmtDate(i.dueDate)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold tabular-nums">{fmtMoney(i.balance, i.currencySymbol)}</p>
                    {i.isOverdue && <p className="text-[11px] text-red-600 font-semibold">Overdue</p>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400 py-8 text-center">Nothing waiting for payment.</p>
          )}
        </Card>
        <Card title="Recent payments" padded={false}>
          {recentPayments.length ? (
            <ul className="divide-y divide-slate-50">
              {recentPayments.map((p, idx) => (
                <li key={idx} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{p.client}</p>
                    <p className="text-xs text-slate-400">{p.number} · {fmtDate(p.date)} · {methodLabel(p.method)}</p>
                  </div>
                  <p className="text-sm font-semibold text-emerald-600 tabular-nums shrink-0">+ {fmtMoney(p.amount, p.currencySymbol)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-8 text-center text-slate-400 text-sm"><FiFileText className="mx-auto mb-2" />No payments recorded yet.</div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default Overview;
