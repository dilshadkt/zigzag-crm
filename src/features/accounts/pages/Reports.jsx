import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiDownload } from "react-icons/fi";
import CashBookReport from "../components/CashBookReport";
import { TransferButtons } from "../components/CashTransfer";
import SalaryWarning from "../components/SalaryWarning";
import { DivisionFilter } from "../components/Division";
import { useAccountsContext } from "../context";
import { useExpenseReport, useGst, usePayrollReport, usePnl, useProfitability, useReceivables, useSalesReport } from "../hooks/useAccounts";
import { BANK_METHODS, downloadCsv, fmtDate, fmtMoney, monthLabel, rangePresets } from "../utils/format";
import { Card, DateRangeFilter, ErrorState, PageHeader, SegmentedTabs, Spinner, StatCard, Table, btnGhost, inputCls } from "../components/ui";

const Wrap = ({ q, children }) => {
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  return children(q.data);
};

const ExportButton = ({ onClick }) => (
  <button className={btnGhost} onClick={onClick}><FiDownload /> Export CSV</button>
);

// Highest / lowest carry a word and an arrow as well as a colour
const MonthMark = ({ m }) => (
  <>
    {m.isHighest && <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">▲ Highest</span>}
    {m.isLowest && <span className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">▼ Lowest</span>}
    {m.inProgress && <span className="ml-2 text-[11px] text-slate-400">so far, not ranked</span>}
  </>
);

const BillCell = ({ bill, symbol, onOpen }) =>
  bill ? (
    <button type="button" disabled={!onOpen} onClick={() => onOpen?.(bill._id)} className={`text-right ${onOpen ? "hover:underline" : "cursor-default"}`}>
      <span className="block font-semibold text-slate-800">{fmtMoney(bill.amount, symbol)}</span>
      <span className="block text-[11px] text-slate-400 truncate max-w-[180px]">{[bill.client, bill.number].filter(Boolean).join(" · ")}</span>
    </button>
  ) : (
    <span className="text-slate-300">—</span>
  );

const monthWithTies = (best, symbol) =>
  best ? { value: fmtMoney(best.sales, symbol), sub: `${monthLabel(best.month, true)}${best.ties > 1 ? ` and ${best.ties - 1} more` : ""}` } : { value: "—", sub: "needs two finished months" };

const SalesReport = ({ range, division, symbol }) => {
  const navigate = useNavigate();
  const { permissions } = useAccountsContext();
  const q = useSalesReport({ ...range, division });
  const openBill = permissions.invoicesView ? (id) => navigate(`/accounts/invoices/${id}`) : undefined;
  return (
    <Wrap q={q}>
      {(d) => {
        const showFees = division !== "agency" && d.months.some((m) => m.fees > 0);
        const high = monthWithTies(d.highestMonth, symbol);
        const low = monthWithTies(d.lowestMonth, symbol);
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Total sales" value={fmtMoney(d.totals.sales, symbol)} sub={`${d.totals.bills} bill${d.totals.bills === 1 ? "" : "s"}`} />
              <StatCard label="Highest month" value={high.value} sub={high.sub} tone={d.highestMonth ? "good" : "default"} />
              <StatCard label="Lowest month" value={low.value} sub={low.sub} tone={d.lowestMonth ? "bad" : "default"} />
              <StatCard label="Monthly average" value={d.totals.monthlyAverage === null ? "—" : fmtMoney(d.totals.monthlyAverage, symbol)} sub="finished months" />
            </div>
            <Card
              title="Sales by month"
              subtitle="Before tax. Each month shows its biggest and smallest bill."
              padded={false}
              actions={<ExportButton onClick={() => downloadCsv("sales-by-month.csv", [
                ["Month", "Bills", "Invoiced sales", "Course fees", "Total sales", "Mark", "Highest bill", "Highest bill client", "Highest bill number", "Lowest bill", "Lowest bill client", "Lowest bill number"],
                ...d.months.map((m) => [m.month, m.bills, m.invoiceSales, m.fees, m.sales, m.isHighest ? "Highest" : m.isLowest ? "Lowest" : m.inProgress ? "In progress" : "",
                  m.highest?.amount ?? "", m.highest?.client ?? "", m.highest?.number ?? "", m.lowest?.amount ?? "", m.lowest?.client ?? "", m.lowest?.number ?? ""]),
              ])} />}
            >
              <Table
                rows={d.months}
                rowKey={(r) => r.month}
                rowClassName={(r) => (r.isHighest ? "bg-emerald-50" : r.isLowest ? "bg-red-50" : "")}
                empty={<p className="p-8 text-center text-sm text-slate-400">No months in this period.</p>}
                columns={[
                  { key: "m", title: "Month", render: (r) => <span className="whitespace-nowrap"><span className="font-semibold text-slate-800">{monthLabel(r.month, true)}</span><MonthMark m={r} /></span> },
                  { key: "b", title: "Bills", align: "right", render: (r) => <span className="text-slate-500">{r.bills}</span> },
                  ...(showFees ? [{ key: "f", title: "Course fees", align: "right", render: (r) => <span className="text-slate-500">{fmtMoney(r.fees, symbol)}</span> }] : []),
                  { key: "s", title: "Sales", align: "right", render: (r) => <span className="font-bold text-slate-800">{fmtMoney(r.sales, symbol)}</span> },
                  { key: "h", title: "Highest bill", align: "right", render: (r) => <BillCell bill={r.highest} symbol={symbol} onOpen={openBill} /> },
                  { key: "l", title: "Lowest bill", align: "right", render: (r) => <BillCell bill={r.lowest} symbol={symbol} onOpen={openBill} /> },
                ]}
              />
            </Card>
            <p className="text-xs text-slate-500">Sales is what you invoiced before GST in each month (drafts and void invoices are left out), plus academy course fees on the day they are received. The highest and lowest month compare finished months only; the current month is shown but not ranked. Highest and lowest bill are single invoices; a month with one invoice shows it once.</p>
          </div>
        );
      }}
    </Wrap>
  );
};

const Pnl = ({ range, division, symbol }) => {
  const q = usePnl({ ...range, division });
  return (
    <Wrap q={q}>
      {(d) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Sales" value={fmtMoney(d.totals.revenue, symbol)} />
            <StatCard label="Expenses" value={fmtMoney(d.totals.expenses, symbol)} sub="salaries included" />
            <StatCard label="Profit" value={fmtMoney(d.totals.profit, symbol)} tone={d.totals.profit >= 0 ? "good" : "bad"} sub={d.totals.otherIncome ? "Sales + other income − Expenses" : "Sales − Expenses"} />
            <StatCard label="Margin" value={d.totals.margin === null ? "—" : `${d.totals.margin}%`} sub={d.totals.otherIncome ? "profit as a share of sales and other income" : "profit as a share of sales"} />
          </div>
          <SalaryWarning warning={d.salaryWarning} symbol={symbol} />
          <Card title="How the profit is worked out" padded={false}>
            <table className="w-full text-sm" aria-label="Profit calculation">
              <tbody>
                {[
                  { label: "Sales", value: d.totals.revenue, strong: true },
                  { label: "Invoiced sales", note: "sales bills, before tax", value: d.totals.invoiceSales, part: true },
                  ...(division === "agency" ? [] : [{ label: "Course fees received", note: "academy", value: d.totals.fees, part: true }]),
                  { label: "Other income", note: "interest, commission, rent and the like", value: d.totals.otherIncome, strong: true },
                  { label: "Expenses", header: true },
                  { label: "General expenses", value: d.totals.general, part: true },
                  { label: "Purchases", value: d.totals.purchases, part: true },
                  { label: "Salaries", note: "from approved payroll", value: d.totals.payroll, part: true },
                  { label: "Depreciation", note: "this period's share of assets", value: d.totals.depreciation, part: true },
                  { label: "Total expenses", value: d.totals.expenses, strong: true },
                  { label: "Profit = Sales + Other income − Expenses", value: d.totals.profit, strong: true, result: true },
                ].map((row) => (
                  <tr key={row.label} className={`border-t border-slate-50 ${row.result ? "bg-slate-50" : ""}`}>
                    <th scope="row" className={`px-5 py-2.5 text-left ${row.part ? "pl-10 font-normal text-slate-600" : "font-bold text-slate-800"}`}>
                      {row.label}
                      {row.note && <span className="ml-2 text-xs font-normal text-slate-400">{row.note}</span>}
                    </th>
                    <td className={`px-5 py-2.5 text-right tabular-nums whitespace-nowrap ${row.strong ? "font-bold" : "text-slate-600"} ${row.result ? (row.value >= 0 ? "text-emerald-600" : "text-red-600") : ""}`}>
                      {row.header ? null : fmtMoney(row.value, symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card title="Month by month" padded={false} actions={<ExportButton onClick={() => downloadCsv(`profit-and-loss.csv`, [["Month", "Sales", "Invoiced sales", "Course fees", "Other income", "Collected", "General expenses", "Purchases", "Salaries", "Depreciation", "Total expenses", "Profit"], ...d.months.map((m) => [m.month, m.revenue, m.invoiceSales, m.fees, m.otherIncome, m.collected, m.general, m.purchases, m.payroll, m.depreciation, m.expenses, m.profit])])} />}>
            <Table
              rows={d.months}
              rowKey={(r) => r.month}
              columns={[
                { key: "m", title: "Month", render: (r) => monthLabel(r.month, true) },
                { key: "r", title: "Sales", align: "right", render: (r) => fmtMoney(r.revenue, symbol) },
                { key: "oi", title: "Other income", align: "right", render: (r) => <span className="text-slate-500">{fmtMoney(r.otherIncome, symbol)}</span> },
                { key: "g", title: "General", align: "right", render: (r) => <span className="text-slate-500">{fmtMoney(r.general, symbol)}</span> },
                { key: "pu", title: "Purchases", align: "right", render: (r) => <span className="text-slate-500">{fmtMoney(r.purchases, symbol)}</span> },
                { key: "p", title: "Salaries", align: "right", render: (r) => <span className="text-slate-500">{fmtMoney(r.payroll, symbol)}</span> },
                { key: "dp", title: "Depreciation", align: "right", render: (r) => <span className="text-slate-500">{fmtMoney(r.depreciation, symbol)}</span> },
                { key: "e", title: "Total expenses", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.expenses, symbol)}</span> },
                { key: "pr", title: "Profit", align: "right", render: (r) => <span className={`font-semibold ${r.profit < 0 ? "text-red-600" : ""}`}>{fmtMoney(r.profit, symbol)}</span> },
              ]}
            />
          </Card>
          <p className="text-xs text-slate-500">Sales is what you invoiced (before GST) in each month, plus academy course fees on the day they are received. Other income (recorded under Other Income) counts on the day it is received; the owner&apos;s capital is not income. Expenses count paid and unpaid records, not pending or rejected ones. Salaries are the pay earned on approved payslips plus employer PF and ESI, so a payroll that is still a draft is not counted. Assets are not a cost when bought: their monthly depreciation is counted instead, up to the current month. Salaries and depreciation count by whole month.</p>
        </div>
      )}
    </Wrap>
  );
};

const Receivables = ({ division, symbol }) => {
  const navigate = useNavigate();
  const q = useReceivables({ division });
  return (
    <Wrap q={q}>
      {(d) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <StatCard label="Total owed" value={fmtMoney(d.totals.total, symbol)} />
            <StatCard label="Not yet due" value={fmtMoney(d.totals.current, symbol)} />
            <StatCard label="1–30 late" value={fmtMoney(d.totals.d1_30, symbol)} tone={d.totals.d1_30 ? "warn" : "default"} />
            <StatCard label="31–60 late" value={fmtMoney(d.totals.d31_60, symbol)} tone={d.totals.d31_60 ? "warn" : "default"} />
            <StatCard label="61–90 late" value={fmtMoney(d.totals.d61_90, symbol)} tone={d.totals.d61_90 ? "bad" : "default"} />
            <StatCard label="90+ late" value={fmtMoney(d.totals.d90plus, symbol)} tone={d.totals.d90plus ? "bad" : "default"} />
          </div>
          <Card title="By client" padded={false} actions={<ExportButton onClick={() => downloadCsv("receivables.csv", [["Client", "Not due", "1-30", "31-60", "61-90", "90+", "Total"], ...d.clients.map((c) => [c.name, c.current, c.d1_30, c.d31_60, c.d61_90, c.d90plus, c.total])])} />}>
            <Table
              rows={d.clients}
              rowKey={(r) => r.name}
              onRowClick={(r) => r.project && navigate(`/accounts/clients/${r.project}`)}
              empty={<p className="p-8 text-center text-sm text-slate-400">Nobody owes you anything right now.</p>}
              columns={[
                { key: "n", title: "Client", render: (r) => <span className="font-semibold text-slate-800">{r.name}</span> },
                { key: "a", title: "Not due", align: "right", render: (r) => fmtMoney(r.current, symbol) },
                { key: "b", title: "1–30", align: "right", render: (r) => fmtMoney(r.d1_30, symbol) },
                { key: "c", title: "31–60", align: "right", render: (r) => fmtMoney(r.d31_60, symbol) },
                { key: "d", title: "61–90", align: "right", render: (r) => fmtMoney(r.d61_90, symbol) },
                { key: "e", title: "90+", align: "right", render: (r) => <span className={r.d90plus ? "text-red-600" : ""}>{fmtMoney(r.d90plus, symbol)}</span> },
                { key: "t", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
              ]}
            />
          </Card>
        </div>
      )}
    </Wrap>
  );
};

const Gst = ({ range, division, symbol }) => {
  const q = useGst({ ...range, division });
  return (
    <Wrap q={q}>
      {(d) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Taxable sales" value={fmtMoney(d.output.taxable, symbol)} />
            <StatCard label="GST collected" value={fmtMoney(d.output.tax, symbol)} sub={`CGST ${fmtMoney(d.output.cgst, symbol)} · SGST ${fmtMoney(d.output.sgst, symbol)} · IGST ${fmtMoney(d.output.igst, symbol)}`} />
            <StatCard label="GST paid on expenses" value={fmtMoney(d.input, symbol)} sub="input tax credit" />
            <StatCard label={d.netPayable >= 0 ? "Net GST payable" : "Net credit"} value={fmtMoney(Math.abs(d.netPayable), symbol)} tone={d.netPayable > 0 ? "warn" : "good"} />
          </div>
          {!d.gstin && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">Add your GSTIN in Accounts → Settings so it prints on invoices.</p>}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="By tax rate" padded={false}>
              <Table rows={d.byRate} rowKey={(r) => r.rate} empty={<p className="p-6 text-center text-sm text-slate-400">No sales in this period.</p>} dense columns={[
                { key: "r", title: "Rate", render: (r) => `${r.rate}%` },
                { key: "t", title: "Taxable", align: "right", render: (r) => fmtMoney(r.taxable, symbol) },
                { key: "x", title: "Tax", align: "right", render: (r) => fmtMoney(r.tax, symbol) },
              ]} />
            </Card>
            <Card title="By month" padded={false}>
              <Table rows={d.monthly} rowKey={(r) => r.month} empty={<p className="p-6 text-center text-sm text-slate-400">No sales in this period.</p>} dense columns={[
                { key: "m", title: "Month", render: (r) => monthLabel(r.month, true) },
                { key: "t", title: "Taxable", align: "right", render: (r) => fmtMoney(r.taxable, symbol) },
                { key: "g", title: "GST", align: "right", render: (r) => fmtMoney(r.cgst + r.sgst + r.igst, symbol) },
              ]} />
            </Card>
          </div>
          <Card title="Sales register" subtitle="One row per invoice, ready for your CA" padded={false}
            actions={<ExportButton onClick={() => downloadCsv("gst-sales-register.csv", [["Invoice", "Date", "Client", "GSTIN", "Place of supply", "Taxable", "CGST", "SGST", "IGST", "Total"], ...d.register.map((r) => [r.number, fmtDate(r.date), r.client, r.gstin, r.placeOfSupply, r.taxable, r.cgst, r.sgst, r.igst, r.total])])} />}>
            <Table rows={d.register} rowKey={(r) => r.number} dense empty={<p className="p-6 text-center text-sm text-slate-400">No invoices in this period.</p>} columns={[
              { key: "n", title: "Invoice", render: (r) => <span className="font-semibold">{r.number}</span> },
              { key: "d", title: "Date", render: (r) => fmtDate(r.date) },
              { key: "c", title: "Client", render: (r) => <div>{r.client}<p className="text-[11px] text-slate-400">{r.gstin || "Unregistered"}</p></div> },
              { key: "t", title: "Taxable", align: "right", render: (r) => fmtMoney(r.taxable, symbol) },
              { key: "cg", title: "CGST", align: "right", render: (r) => fmtMoney(r.cgst, symbol) },
              { key: "sg", title: "SGST", align: "right", render: (r) => fmtMoney(r.sgst, symbol) },
              { key: "ig", title: "IGST", align: "right", render: (r) => fmtMoney(r.igst, symbol) },
              { key: "to", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
            ]} />
          </Card>
        </div>
      )}
    </Wrap>
  );
};

const PayrollReport = ({ range, division, symbol }) => {
  const q = usePayrollReport({ ...range, division });
  return (
    <Wrap q={q}>
      {(d) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <StatCard label="Gross pay" value={fmtMoney(d.totals.gross, symbol)} />
            <StatCard label="Net pay" value={fmtMoney(d.totals.net, symbol)} />
            <StatCard label="PF (both shares)" value={fmtMoney(d.totals.pf, symbol)} />
            <StatCard label="ESI (both shares)" value={fmtMoney(d.totals.esi, symbol)} />
            <StatCard label="PT + TDS" value={fmtMoney(d.totals.pt + d.totals.tds, symbol)} sub={`PT ${fmtMoney(d.totals.pt, symbol)} · TDS ${fmtMoney(d.totals.tds, symbol)}`} />
          </div>
          <Card title="By month" subtitle="Approved and paid payroll only" padded={false} actions={<ExportButton onClick={() => downloadCsv("payroll-summary.csv", [["Month", "Employees", "Gross", "Deductions", "Net", "Employer cost", "PF", "ESI", "PT", "TDS"], ...d.months.map((m) => [m.month, m.employees, m.gross, m.deductions, m.net, m.employerCost, m.pf, m.esi, m.pt, m.tds])])} />}>
            <Table rows={d.months} rowKey={(r) => r.month} empty={<p className="p-8 text-center text-sm text-slate-400">No approved payroll in this period.</p>} columns={[
              { key: "m", title: "Month", render: (r) => monthLabel(r.month, true) },
              { key: "e", title: "Staff", align: "right", render: (r) => r.employees },
              { key: "g", title: "Gross", align: "right", render: (r) => fmtMoney(r.gross, symbol) },
              { key: "n", title: "Net pay", align: "right", render: (r) => fmtMoney(r.net, symbol) },
              { key: "pf", title: "PF", align: "right", render: (r) => fmtMoney(r.pf, symbol) },
              { key: "esi", title: "ESI", align: "right", render: (r) => fmtMoney(r.esi, symbol) },
              { key: "pt", title: "PT", align: "right", render: (r) => fmtMoney(r.pt, symbol) },
              { key: "tds", title: "TDS", align: "right", render: (r) => fmtMoney(r.tds, symbol) },
              { key: "c", title: "Cost to company", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.employerCost, symbol)}</span> },
            ]} />
          </Card>
        </div>
      )}
    </Wrap>
  );
};

const ExpenseReport = ({ range, division, symbol }) => {
  const q = useExpenseReport({ ...range, division });
  return (
    <Wrap q={q}>
      {(d) => (
        <div className="space-y-4">
          <StatCard label="Total spent" value={fmtMoney(d.total, symbol)} sub="expenses and purchases; assets are listed under Assets" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="By category" padded={false} actions={<ExportButton onClick={() => downloadCsv("expenses-by-category.csv", [["Category", "Count", "GST", "Total"], ...d.byCategory.map((c) => [c.category, c.count, c.tax, c.total])])} />}>
              <Table rows={d.byCategory} rowKey={(r) => r.category} dense empty={<p className="p-6 text-center text-sm text-slate-400">No expenses.</p>} columns={[
                { key: "c", title: "Category", render: (r) => r.category },
                { key: "n", title: "Count", align: "right", render: (r) => r.count },
                { key: "t", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
              ]} />
            </Card>
            <Card title="Top vendors" padded={false}>
              <Table rows={d.byVendor} rowKey={(r) => r.vendor} dense empty={<p className="p-6 text-center text-sm text-slate-400">No vendors recorded.</p>} columns={[
                { key: "v", title: "Vendor", render: (r) => r.vendor },
                { key: "n", title: "Bills", align: "right", render: (r) => r.count },
                { key: "t", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
              ]} />
            </Card>
            <Card title="By client" padded={false}>
              <Table rows={d.byClient} rowKey={(r) => r.project} dense empty={<p className="p-6 text-center text-sm text-slate-400">No expenses charged to clients.</p>} columns={[
                { key: "c", title: "Client", render: (r) => r.name },
                { key: "t", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
              ]} />
            </Card>
            <Card title="By month" padded={false}>
              <Table rows={d.byMonth} rowKey={(r) => r.month} dense empty={<p className="p-6 text-center text-sm text-slate-400">No expenses.</p>} columns={[
                { key: "m", title: "Month", render: (r) => monthLabel(r.month, true) },
                { key: "t", title: "Total", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.total, symbol)}</span> },
              ]} />
            </Card>
          </div>
        </div>
      )}
    </Wrap>
  );
};

const Profitability = ({ range, division, symbol }) => {
  const navigate = useNavigate();
  const q = useProfitability({ ...range, division });
  return (
    <Wrap q={q}>
      {(d) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Revenue" value={fmtMoney(d.totals.revenue, symbol)} />
            <StatCard label="Direct expenses" value={fmtMoney(d.totals.expenses, symbol)} />
            <StatCard label="Team cost" value={fmtMoney(d.totals.laborCost, symbol)} sub={`${d.totals.laborHours} hrs logged`} />
            <StatCard label="Profit on clients" value={fmtMoney(d.totals.profit, symbol)} tone={d.totals.profit >= 0 ? "good" : "bad"} />
          </div>
          <Card title="Which clients make money" subtitle="Revenue minus direct expenses minus the salary cost of time logged on their tasks" padded={false}
            actions={<ExportButton onClick={() => downloadCsv("client-profitability.csv", [["Client", "Revenue", "Expenses", "Hours", "Team cost", "Profit", "Margin %"], ...d.clients.map((c) => [c.name, c.revenue, c.expenses, c.laborHours, c.laborCost, c.profit, c.margin])])} />}>
            <Table rows={d.clients} rowKey={(r) => r.project || r.accountClient || "unlinked"} onRowClick={(r) => navigate(r.project ? `/accounts/clients/${r.project}` : "/accounts/invoices")} empty={<p className="p-8 text-center text-sm text-slate-400">No client activity in this period.</p>} columns={[
              { key: "n", title: "Client", render: (r) => <span className="font-semibold text-slate-800">{r.name}{r.unlinked && <span className="ml-2 text-xs font-normal text-amber-600">open each invoice and pick its client</span>}</span> },
              { key: "r", title: "Revenue", align: "right", render: (r) => fmtMoney(r.revenue, symbol) },
              { key: "e", title: "Expenses", align: "right", render: (r) => fmtMoney(r.expenses, symbol) },
              { key: "h", title: "Hours", align: "right", render: (r) => r.laborHours },
              { key: "l", title: "Team cost", align: "right", render: (r) => fmtMoney(r.laborCost, symbol) },
              { key: "p", title: "Profit", align: "right", render: (r) => <span className={`font-semibold ${r.profit < 0 ? "text-red-600" : "text-emerald-600"}`}>{fmtMoney(r.profit, symbol)}</span> },
              { key: "m", title: "Margin", align: "right", render: (r) => (r.margin === null ? "—" : `${r.margin}%`) },
            ]} />
          </Card>
          <p className="text-xs text-slate-500">Team cost uses each person's monthly cost to company divided by the costing hours per month in Settings. It only covers time logged with the task timer.</p>
        </div>
      )}
    </Wrap>
  );
};

const REPORTS = [
  { value: "pnl", label: "Profit & loss" },
  { value: "sales", label: "Sales" },
  { value: "cash", label: "Cash report" },
  { value: "bank", label: "Bank report" },
  { value: "profit", label: "Client profitability" },
  { value: "receivables", label: "Receivables" },
  { value: "gst", label: "GST" },
  { value: "payroll", label: "Payroll" },
  { value: "expenses", label: "Expenses" },
];

const Reports = () => {
  const { settings, symbol, permissions } = useAccountsContext();
  const presets = useMemo(() => rangePresets(settings?.financialYearStartMonth || 4), [settings]);
  const [tab, setTab] = useState("pnl");
  const [division, setDivision] = useState("");
  const [method, setMethod] = useState("");
  const [range, setRange] = useState({ from: presets[3].from, to: presets[3].to });
  const tabs = REPORTS.filter((r) => (r.value === "payroll" ? permissions.reportsView || permissions.payrollView : true));

  return (
    <div>
      <PageHeader title="Reports" subtitle="Numbers for you, your CA and your tax filings." actions={(tab === "cash" || tab === "bank") && <TransferButtons division={division} />} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} />
        <DivisionFilter value={division} onChange={setDivision} />
      </div>
      {tab !== "receivables" && (
        <div className="mb-4">
          <DateRangeFilter value={range} onChange={setRange} fyStartMonth={settings?.financialYearStartMonth}>
            {tab === "bank" && (
              <select className={`${inputCls} !w-auto !py-1.5 !text-xs`} value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Method">
                <option value="">All methods</option>
                {BANK_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            )}
          </DateRangeFilter>
        </div>
      )}
      {tab === "pnl" && <Pnl range={range} division={division} symbol={symbol} />}
      {tab === "sales" && <SalesReport range={range} division={division} symbol={symbol} />}
      {(tab === "cash" || tab === "bank") && <CashBookReport key={tab} book={tab} range={range} division={division} method={tab === "bank" ? method : ""} />}
      {tab === "profit" && <Profitability range={range} division={division} symbol={symbol} />}
      {tab === "receivables" && <Receivables division={division} symbol={symbol} />}
      {tab === "gst" && <Gst range={range} division={division} symbol={symbol} />}
      {tab === "payroll" && <PayrollReport range={range} division={division} symbol={symbol} />}
      {tab === "expenses" && <ExpenseReport range={range} division={division} symbol={symbol} />}
    </div>
  );
};

export default Reports;
