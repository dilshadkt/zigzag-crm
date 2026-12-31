import React, { useMemo, useState } from "react";
import { FiCheckCircle, FiClock, FiDownload, FiLock } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useApproveCostMonth, useClientLookup, useCostApproval, useCostMonth, useReopenCostMonth, useSaveCostRules, useSetCostCheck } from "../hooks/useAccounts";
import { currentMonthKey, divisionLabel, downloadCsv, fmtDate, fmtMoney, monthLabel } from "../utils/format";
import { ClientTable } from "./ClientProfit";
import { DivisionBadge } from "./Division";
import SalaryWarning from "./SalaryWarning";
import SearchableSelect from "./SearchableSelect";
import { Card, ConfirmModal, Drawer, ErrorState, Field, Spinner, StatCard, Table, btnGhost, btnPrimary, btnSmall, inputCls } from "./ui";

const CHECKS = {
  salaries: ["Salary allocation", "Each person's Agency and Academy share is right"],
  staffCosts: ["Direct and shared salaries", "Time on clients is right, and own projects are left out"],
  commonExpenses: ["Common expenses", "Client bills have their client; the rest are office costs"],
  clientProfit: ["Client profitability", "The final report looks right"],
};
const FIGURES = { revenue: "revenue", directExpenses: "direct expenses", directStaff: "direct staff", sharedStaff: "shared staff", common: "common expenses", profit: "profit" };
const ACTIONS = { shares: "Salary share", rules: "Rules", approved: "Approved", reopened: "Reopened" };

const lastMonth = () => {
  const [y, m] = currentMonthKey().split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};

/** Which projects are the company's own, and how long one time entry may count. */
const RulesDrawer = ({ isOpen, onClose, month, rules }) => {
  const save = useSaveCostRules();
  const lookup = useClientLookup(isOpen);
  const [own, setOwn] = useState(rules.internalProjects.map((p) => p._id));
  const [cap, setCap] = useState(rules.maxHoursPerLog ? String(rules.maxHoursPerLog) : "");
  const options = useMemo(() => {
    const all = new Map([...rules.internalProjects, ...(lookup.data?.clients || [])].map((p) => [p._id, { value: p._id, label: String(p.name || "").trim() || "Unnamed" }]));
    return [...all.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [lookup.data, rules]);
  const submit = async () => {
    try {
      await save.mutateAsync({ month, data: { internalProjects: own, maxHoursPerLog: cap === "" ? null : Number(cap) } });
      onClose();
    } catch {
      // Already shown
    }
  };
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="How costs are divided" subtitle={`From ${monthLabel(month, true)} on, until a later month is changed`}
      footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={save.isPending} onClick={submit}>{save.isPending ? "Saving…" : "Save"}</button></>}>
      <div className="space-y-5">
        <Field group label="Our own projects" hint="Time on these is not client work, and spending on them is a common expense.">
          <SearchableSelect multiple value={own} onChange={setOwn} options={options} placeholder="None" clearLabel="None" searchPlaceholder="Search projects" summary={(ids) => options.filter((o) => ids.includes(o.value)).map((o) => o.label).join(", ")} />
        </Field>
        <Field label="Longest a single time entry can count (hours)" hint="For timers left running. Leave empty to count time as recorded.">
          <input type="number" min="1" max="24" step="0.5" className={inputCls} value={cap} onChange={(e) => setCap(e.target.value)} placeholder="As recorded" />
        </Field>
      </div>
    </Drawer>
  );
};

/** The report as it stood when it was approved, after the month was opened again. */
const PastApproval = ({ month, id, onClose, symbol }) => {
  const q = useCostApproval(month, id);
  return (
    <Drawer isOpen={!!id} onClose={onClose} width="max-w-5xl" title={`${monthLabel(month, true)} as approved`} subtitle={q.data && fmtDate(q.data.approvedAt)}>
      {q.isLoading ? <Spinner /> : q.isError ? <ErrorState error={q.error} /> : q.data && <ClientTable clients={q.data.report.clients} totals={q.data.report.totals} symbol={symbol} fileName={`client-profitability-${month}-approved.csv`} />}
    </Drawer>
  );
};

const Working = ({ rows, symbol }) => (
  <table className="w-full text-sm">
    <tbody>
      {rows.map(([label, value, strong]) => (
        <tr key={label} className="border-t border-slate-50 first:border-0">
          <th scope="row" className={`px-5 py-2 text-left ${strong ? "font-bold text-slate-800" : "font-normal text-slate-600"}`}>{label}</th>
          <td className={`px-5 py-2 text-right tabular-nums ${strong ? "font-bold" : "text-slate-600"}`}>{fmtMoney(value, symbol)}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const Month = ({ d, symbol, reload }) => {
  const { permissions } = useAccountsContext();
  const { month, report: r } = d;
  const [rulesOpen, setRulesOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [past, setPast] = useState(null);
  const check = useSetCostCheck();
  const approve = useApproveCostMonth();
  const reopen = useReopenCostMonth();
  const approved = d.status === "approved";
  const allDone = d.checks.every((c) => c.done);
  const w = r.working;
  const agencyClients = r.clients.filter((c) => c.hours > 0);

  const act = async (mutation, args) => {
    try {
      await mutation.mutateAsync({ month, ...args });
      setConfirm(null);
    } catch {
      // Already shown. The figures may have been out of date
      setConfirm(null);
      reload();
    }
  };

  return (
    <div className="space-y-4">
      {approved ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-emerald-800"><FiLock className="shrink-0" /> Approved by {d.approvals[0]?.approvedBy || "someone"} on {fmtDate(d.approvals[0]?.approvedAt)}. These are the figures as approved.</p>
          {d.canChange && <button className={btnSmall} onClick={() => setConfirm("reopen")}>Reopen</button>}
        </div>
      ) : (
        <Card title="Check and approve" subtitle={d.notReady || (allDone ? "Everything is checked." : "Tick each part once you have looked at it.")}
          actions={d.canChange && <button className={btnPrimary} disabled={!!d.notReady || !allDone || approve.isPending} onClick={() => setConfirm("approve")}><FiCheckCircle /> Approve month</button>}>
          <div className="grid sm:grid-cols-2 gap-2">
            {d.checks.map((c) => (
              <label key={c.key} className="flex items-start gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5">
                <input type="checkbox" className="mt-1" checked={c.done} disabled={!d.canChange || check.isPending} onChange={(e) => check.mutate({ month, data: { key: c.key, done: e.target.checked } })} />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">{CHECKS[c.key][0]}</span>
                  <span className="block text-xs text-slate-500">{c.done ? `Checked by ${c.by || "someone"}, ${fmtDate(c.at)}` : CHECKS[c.key][1]}</span>
                </span>
              </label>
            ))}
          </div>
        </Card>
      )}

      {d.changes.length > 0 && (
        <div className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2" role="alert">
          <p className="font-semibold">Records changed after this month was approved. Reopen and approve again to use the new figures.</p>
          <ul className="mt-1 list-disc pl-4">{d.changes.map((c) => <li key={`${c.unit}${c.key}`}>{divisionLabel(c.unit)} {FIGURES[c.key]}: {fmtMoney(c.was, symbol)} → {fmtMoney(c.now, symbol)}</li>)}</ul>
        </div>
      )}
      <SalaryWarning warning={d.salaryWarning} symbol={symbol} />
      {!d.payroll && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">There is no payroll for this month. Only salaries entered as expenses are counted.</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Agency profit" value={fmtMoney(r.units.agency.profit, symbol)} tone={r.units.agency.profit >= 0 ? "good" : "bad"} sub={`from ${fmtMoney(r.units.agency.revenue, symbol)} revenue`} />
        <StatCard label="Academy profit" value={fmtMoney(r.units.academy.profit, symbol)} tone={r.units.academy.profit >= 0 ? "good" : "bad"} sub={`from ${fmtMoney(r.units.academy.revenue, symbol)} revenue`} />
        <StatCard label="Shared across clients" value={fmtMoney(w.sharedStaff + w.common, symbol)} sub="agency salaries and office costs" />
        <StatCard label="Client work" value={`${w.hours} hrs`} sub={w.hours > 0 ? `${fmtMoney((w.sharedStaff + w.common) / w.hours, symbol)} shared cost per hour` : "none recorded"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Salaries" padded={false}>
          <Working symbol={symbol} rows={[["Total salary cost", w.salary, true], ["Academy share", w.academySalary], ["Agency share", w.agencySalary], ["− Already on clients (direct)", w.directStaff], ["Agency shared salary cost", w.sharedStaff, true]]} />
        </Card>
        <Card title="Common expenses" subtitle="Expenses without a client, and depreciation" padded={false}>
          <Working symbol={symbol} rows={[["Agency", w.common, true], ["Academy", w.academyCommon, true]]} />
        </Card>
      </div>

      <Card title="Recorded work" subtitle="Shared costs follow these hours" actions={!approved && d.canChange && <button className={btnSmall} onClick={() => setRulesOpen(true)}>Change rules</button>} padded={false}>
        <div className="px-5 pb-3 text-xs text-slate-500 space-y-1">
          <p>Own projects: {d.rules.internalProjects.map((p) => p.name).join(", ") || "none chosen"}. {d.rules.maxHoursPerLog ? `One time entry counts at most ${d.rules.maxHoursPerLog} hours.` : "Time counts as recorded."}</p>
          {r.ownWork.length > 0 && <p>Left out as not client work: {r.ownWork.map((o) => `${o.name} (${o.hours} hrs)`).join(", ")}.</p>}
          {r.unpaidPeople.length > 0 && <p>No payslip this month, so their hours cost nothing: {r.unpaidPeople.map((p) => `${p.name} (${p.hours} hrs)`).join(", ")}.</p>}
        </div>
        {r.longLogs.length > 0 && (
          <div className="mx-5 mb-3 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
            <p className="flex items-center gap-1.5 font-semibold"><FiClock /> Entries over 12 hours, probably timers left running{d.rules.maxHoursPerLog ? "" : ". Set the longest entry in the rules to limit them"}</p>
            <ul className="mt-1">{r.longLogs.slice(0, 10).map((l, i) => <li key={i}>{l.person} on {l.client}: {l.hours} hrs{l.counted !== l.hours && `, counted as ${l.counted}`}</li>)}</ul>
            {r.longLogs.length > 10 && <p>and {r.longLogs.length - 10} more</p>}
          </div>
        )}
        <Table rows={agencyClients} rowKey={(c) => c.key} dense empty={<p className="p-6 text-center text-sm text-slate-400">No client work was recorded, so shared costs can&apos;t be divided.</p>} columns={[
          { key: "n", title: "Client", render: (c) => c.name },
          { key: "h", title: "Hours", align: "right", render: (c) => c.hours },
          { key: "w", title: "Workload", align: "right", render: (c) => `${c.workload}%` },
          { key: "s", title: "Shared staff", align: "right", render: (c) => fmtMoney(c.sharedStaff, symbol) },
          { key: "c", title: "Common", align: "right", render: (c) => fmtMoney(c.common, symbol) },
        ]} />
      </Card>

      {r.staff && (
        <Card title="Salary by person" padded={false} actions={<button className={btnGhost} onClick={() => downloadCsv(`salary-cost-${month}.csv`, [["Employee", "Salary cost", "Agency %", "Agency", "Academy %", "Academy", "Client hours", "Direct", "Shared"], ...r.staff.map((s) => [s.name, s.cost, s.shares.agency, s.agency, s.shares.academy, s.academy, s.clientHours, s.direct, s.shared])])}><FiDownload /> Export CSV</button>}>
          <Table rows={r.staff} rowKey={(s) => s.employee} dense empty={<p className="p-6 text-center text-sm text-slate-400">No approved payroll for this month.</p>} columns={[
            { key: "n", title: "Employee", render: (s) => <span className="font-semibold text-slate-800">{s.name}</span> },
            { key: "c", title: "Salary cost", align: "right", render: (s) => fmtMoney(s.cost, symbol) },
            { key: "ac", title: "Academy", align: "right", render: (s) => <span>{fmtMoney(s.academy, symbol)} <span className="text-xs text-slate-400">{s.shares.academy}%</span></span> },
            { key: "ag", title: "Agency", align: "right", render: (s) => <span>{fmtMoney(s.agency, symbol)} <span className="text-xs text-slate-400">{s.shares.agency}%</span></span> },
            { key: "h", title: "Client hours", align: "right", render: (s) => s.clientHours },
            { key: "d", title: "Direct", align: "right", render: (s) => fmtMoney(s.direct, symbol) },
            { key: "s", title: "Shared", align: "right", render: (s) => fmtMoney(s.shared, symbol) },
          ]} />
        </Card>
      )}

      <Card title="Expenses counted as common" subtitle={approved ? "As they are now. Set a client on one in Expenses to make it direct" : "Set a client on one in Expenses to make it direct"} padded={false}>
        <div className="max-h-80 overflow-y-auto">
          <Table rows={d.commonExpenses} dense empty={<p className="p-6 text-center text-sm text-slate-400">None this month.</p>} columns={[
            { key: "d", title: "Date", render: (e) => <span className="whitespace-nowrap">{fmtDate(e.date)}</span> },
            { key: "c", title: "Category", render: (e) => e.category },
            { key: "t", title: "Details", render: (e) => <span>{e.description}{e.vendor && <span className="text-slate-400"> · {e.vendor}</span>}</span> },
            { key: "u", title: "Unit", render: (e) => <DivisionBadge value={e.division} split={e.split} /> },
            { key: "a", title: "Amount", align: "right", render: (e) => fmtMoney(e.amount, symbol) },
          ]} />
        </div>
      </Card>

      <ClientTable clients={r.clients} totals={r.totals} symbol={symbol} fileName={`client-profitability-${month}.csv`} />

      {(d.history.length > 0 || d.approvals.length > 0) && (
        <Card title="History">
          <ul className="divide-y divide-slate-100">
            {d.history.map((h, i) => (
              <li key={i} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
                <span className="text-slate-700"><span className="font-semibold">{ACTIONS[h.action] || h.action}</span>{h.detail && ` · ${h.detail}`}</span>
                <span className="text-xs text-slate-400">{[h.by, fmtDate(h.at)].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
          {d.approvals.filter((a) => a.reopenedAt).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {d.approvals.filter((a) => a.reopenedAt).map((a) => <button key={a._id} className={btnSmall} onClick={() => setPast(a._id)}>Report approved on {fmtDate(a.approvedAt)}</button>)}
            </div>
          )}
        </Card>
      )}
      {!permissions.payrollEdit && <p className="text-xs text-slate-500">Changing and approving a month needs the Payroll edit permission.</p>}

      {rulesOpen && <RulesDrawer isOpen onClose={() => setRulesOpen(false)} month={month} rules={d.rules} />}
      <PastApproval month={month} id={past} onClose={() => setPast(null)} symbol={symbol} />
      <ConfirmModal isOpen={confirm === "approve"} onClose={() => setConfirm(null)} title={`Approve ${monthLabel(month, true)}`} confirmLabel="Approve" busy={approve.isPending}
        message="The report is saved as it is now. Salary shares and rules for this month can't be changed unless you reopen it."
        onConfirm={() => act(approve, { fingerprint: d.fingerprint })} />
      <ConfirmModal isOpen={confirm === "reopen"} onClose={() => setConfirm(null)} title={`Reopen ${monthLabel(month, true)}`} confirmLabel="Reopen" busy={reopen.isPending} reasonLabel="Reason" reasonRequired
        message="The approved report is kept in the history. The month has to be checked and approved again."
        onConfirm={(reason) => act(reopen, { reason })} />
    </div>
  );
};

/** Reports > Cost allocation: one month's salaries and office costs divided between clients, checked and approved. */
const CostAllocation = ({ symbol }) => {
  const [month, setMonth] = useState(lastMonth);
  const q = useCostMonth(month);
  return (
    <div className="space-y-4">
      <Field label="Month" className="w-48">
        <input type="month" className={inputCls} value={month} max={currentMonthKey()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </Field>
      {q.isLoading ? <Spinner /> : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : <Month key={month} d={q.data} symbol={symbol} reload={q.refetch} />}
    </div>
  );
};

export default CostAllocation;
