import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiPlus, FiX } from "react-icons/fi";
import { Card, ConfirmModal, Drawer, ErrorState, Field, Spinner, StatusBadge, Table, btnDanger, btnGhost, btnPrimary, btnSmall, inputCls } from "../accounts/components/ui";
import { fmtMoney } from "../accounts/utils/format";
import { Box, MonthPicker, Note } from "../kpi/components";
import { dateText, monthText, sumOf } from "../kpi/utils";
import { useIncentiveSetup, useMonth, useMonthAction } from "./api";
import { Lines, MONTH_STATUS, ModeBadge, Money } from "./shared";

const IN_PAYROLL = { draft: "In the draft payslip", hold: "In a payslip on hold", approved: "In the approved payslip", paid: "Paid", missing: "No payslip has it yet" };

const Reconcile = ({ data, busy, onClose, onSend }) => {
  const [confirm, setConfirm] = useState({ profit: false, cash: false });
  const { pool } = data.figures;
  const tick = (key, label) => <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1" checked={confirm[key]} onChange={(e) => setConfirm({ ...confirm, [key]: e.target.checked })} /> {label}</label>;
  return (
    <Drawer isOpen onClose={onClose} title={`Send ${monthText(data.month)} for review`} subtitle="Someone else reviews it, then an admin approves" footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={() => onSend(confirm)}>Send for review</button></>}>
      <div className="space-y-4">
        <p className="text-sm text-slate-700">Commissions: <b>{fmtMoney(sumOf(data.figures.people, (p) => p.payable))}</b> for {data.figures.people.length} {data.figures.people.length === 1 ? "person" : "people"}.</p>
        <Card title="Team pool" subtitle="Without both ticks the pool stays on hold. Commissions are not affected.">
          <p className="text-sm text-slate-700 mb-3">Operating profit <b><Money value={pool.profit} /></b> gives a pool of <b>{fmtMoney(pool.amount)}</b>.</p>
          <div className="space-y-2">{tick("profit", "All sales, expenses and salaries of the month are entered and correct")}{tick("cash", "There is enough cash to pay the pool")}</div>
        </Card>
      </div>
    </Drawer>
  );
};

const Approve = ({ data, employees, busy, onClose, onSend }) => {
  const { pool, people, pilot } = data.figures;
  const [shares, setShares] = useState([]);
  const [payrollMonth, setPayrollMonth] = useState(data.payrollMonths[0] || "");
  const [note, setNote] = useState("");
  const row = (i, patch) => setShares(shares.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const used = sumOf(shares, (s) => s.amount);
  const total = sumOf(people, (p) => p.payable) + used;
  return (
    <Drawer isOpen onClose={onClose} width="max-w-2xl" title={`Approve ${monthText(data.month)}`} subtitle={pilot ? "Preview: nothing is paid" : "Final. Payroll adds these amounts once."} footer={<><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy || used > pool.available || shares.some((s) => !s.employee || !(s.amount > 0) || !s.reason.trim())} onClick={() => onSend({ shares, payrollMonth, note })}>Approve {fmtMoney(total)}</button></>}>
      <div className="space-y-4">
        {!pilot && total > 0 && <Field label="Add to payroll of" hint="Only payrolls that are not approved yet"><select className={inputCls} value={payrollMonth} onChange={(e) => setPayrollMonth(e.target.value)}>{data.payrollMonths.map((m) => <option key={m} value={m}>{monthText(m)}</option>)}</select></Field>}
        {people.some((p) => p.payable > 0 && !p.onPayroll) && <Note tone="amber">Not on payroll, so no payslip will have it: {people.filter((p) => p.payable > 0 && !p.onPayroll).map((p) => p.name).join(", ")}. Pay them as an expense.</Note>}
        <Card title="Team pool" subtitle={pool.available ? `${fmtMoney(pool.available)} to share. You decide who gets it; what is left is not paid.` : pool.holds.length ? pool.holds.join(". ") : "No pool this month: there is no operating profit"}>
          {shares.map((s, i) => (
            <div key={i} className="flex flex-wrap sm:flex-nowrap items-center gap-2 mb-2">
              <select className={inputCls} aria-label={`Pool person ${i + 1}`} value={s.employee} onChange={(e) => row(i, { employee: e.target.value })}><option value="">Choose</option>{employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}</select>
              <input type="number" min="0" placeholder="₹" aria-label={`Pool amount ${i + 1}`} className={`${inputCls} !w-28`} value={s.amount} onChange={(e) => row(i, { amount: e.target.value })} />
              <input placeholder="Reason" aria-label={`Pool reason ${i + 1}`} className={inputCls} value={s.reason} onChange={(e) => row(i, { reason: e.target.value })} />
              <button className={`${btnSmall} !px-2`} aria-label={`Remove pool person ${i + 1}`} onClick={() => setShares(shares.filter((_, j) => j !== i))}><FiX /></button>
            </div>
          ))}
          {pool.available > 0 && <div className="flex items-center gap-3"><button className={btnSmall} onClick={() => setShares([...shares, { employee: "", amount: "", reason: "" }])}><FiPlus /> Add person</button>{shares.length > 0 && <span className={`text-xs ${used > pool.available ? "text-red-600" : "text-slate-500"}`}>{fmtMoney(used)} of {fmtMoney(pool.available)}</span>}</div>}
        </Card>
        <Field label="Note"><textarea rows={2} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Drawer>
  );
};

const Month = () => {
  const [params, setParams] = useSearchParams();
  const setup = useIncentiveSetup();
  const month = params.get("month") || (setup.data && (setup.data.dueMonth > setup.data.month ? setup.data.month : setup.data.dueMonth));
  const { data, isLoading, isError, error, refetch } = useMonth(month);
  const [panel, setPanel] = useState(null);
  const [ask, setAsk] = useState(null);
  const action = useMonthAction();
  const pick = month && <MonthPicker value={month} onChange={(m) => setParams({ tab: "month", month: m }, { replace: true })} />;
  if (setup.isLoading || isLoading) return <Spinner />;
  if (setup.isError || isError) return <>{pick}<ErrorState error={setup.error || error} onRetry={refetch} /></>;
  const { figures, can, doc } = data;
  const { pool, people } = figures;
  const names = Object.fromEntries(people.map((p) => [p.employee, p.name]));
  const run = (name, body = {}) => action.mutate({ month, action: name, data: { ...body, revision: data.revision ?? undefined } }, { onSuccess: () => { setPanel(null); setAsk(null); } });
  const total = sumOf(people, (p) => p.payable);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {pick}
        <StatusBadge status={data.status} map={MONTH_STATUS} />
        <ModeBadge pilot={figures.pilot} />
        <div className="flex flex-wrap gap-2 ml-auto">
          {can.return && <button className={btnGhost} onClick={() => setAsk({ name: "return", title: "Send it back?", message: "The accountant checks the month again.", reasonLabel: "What to change", reasonRequired: true, confirmLabel: "Send back", danger: true })}>Send back</button>}
          {can.reopen && <button className={btnDanger} onClick={() => setAsk({ name: "reopen", title: `Reopen ${monthText(month)}?`, message: "The approval is removed and the month is checked again.", reasonLabel: "Reason", reasonRequired: true, confirmLabel: "Reopen", danger: true })}>Reopen</button>}
          {setup.data.access.reconcile && data.status === "open" && <button className={btnPrimary} disabled={!can.reconcile} onClick={() => setPanel("reconcile")}>Send for review</button>}
          {can.review && <button className={btnPrimary} disabled={action.isPending} onClick={() => run("review")}>Mark as reviewed</button>}
          {can.approve && <button className={btnPrimary} onClick={() => setPanel("approve")}>Approve</button>}
        </div>
      </div>
      {data.blockers.length > 0 && <Note tone="amber">Before it can be sent for review: {data.blockers.join("; ")}. {(setup.data.access.configure || setup.data.access.reconcile) && <Link className="font-semibold underline" to={`/incentives?tab=sales&month=${month}`}>Open sales and payments</Link>}</Note>}
      {data.why && <Note>{data.why}</Note>}
      {data.status === "open" && !setup.data.rules.some((r) => r.status === "approved" && !r.archived) && <Note tone="amber">No commission rule is approved, so nobody earns yet.</Note>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Box label={data.status === "approved" ? "Approved" : "To pay so far"} value={fmtMoney(total)} sub={figures.pilot ? "Preview, not paid" : doc?.payrollMonth ? `In the ${monthText(doc.payrollMonth)} payroll` : undefined} />
        <Box label="People" value={people.length} />
        <Box label="Operating profit" value={pool.profit === undefined ? "–" : <Money value={pool.profit} />} sub={pool.profit === undefined ? "Only for the accountant and admin" : `Sales ${fmtMoney(pool.sales)}, expenses ${fmtMoney(pool.expenses)}, commissions ${fmtMoney(pool.commissions)}`} />
        <Box label="Team pool" value={fmtMoney(pool.amount)} sub={pool.holds.length ? `On hold. ${pool.holds.join(". ")}` : pool.amount ? "Can be shared" : "No operating profit"} />
      </div>
      <Card title="People" padded={false}>
        <Table rows={people} rowKey={(p) => p.employee} empty={<p className="text-sm text-slate-500 text-center py-8">Nobody has an incentive in this month</p>} columns={[
          { key: "name", title: "Person", render: (p) => <>{p.name}<span className="block text-xs text-slate-500">{p.position}{!p.onPayroll && ", not on payroll"}</span></> },
          { key: "commission", title: "Commission", align: "right", render: (p) => fmtMoney(p.commission) },
          { key: "corrections", title: "Corrections", align: "right", render: (p) => <Money value={p.corrections + p.carriedIn} /> },
          { key: "pool", title: "Pool", align: "right", render: (p) => fmtMoney(p.pool) },
          { key: "payable", title: "To pay", align: "right", render: (p) => <><b>{fmtMoney(p.payable)}</b>{p.carryOut < 0 && <span className="block text-xs text-slate-500">{fmtMoney(-p.carryOut)} off the next one</span>}{data.payroll?.people[p.employee] && <span className="block text-xs text-slate-500">{IN_PAYROLL[data.payroll.people[p.employee]]}</span>}</> },
        ]} />
      </Card>
      <Card title="What it is made of" padded={false}><Lines lines={figures.lines} names={names} /></Card>
      {figures.waiting.length > 0 && <Card title="Waiting for more of the fee"><ul className="space-y-1 text-sm text-slate-700">{figures.waiting.map((w, i) => <li key={i}>{w.name}: {w.customer}, {w.title}. Counts once {fmtMoney(w.need)} is collected.</li>)}</ul></Card>}
      <Card title="Best KPI scores of the month" subtitle="Recognition only. It pays nothing by itself.">
        {data.winners.length ? <ol className="space-y-1 text-sm text-slate-800">{data.winners.map((w, i) => <li key={w.employee}>{i + 1}. {w.name} <span className="text-xs text-slate-500">{w.position}</span> <b className="tabular-nums">{w.score}</b></li>)}</ol> : <p className="text-sm text-slate-500">No KPI review of this month is locked yet.</p>}
      </Card>
      {doc?.appeals?.length > 0 && (
        <Card title="Questions from staff">
          <ul className="divide-y divide-slate-100">{doc.appeals.map((a) => (
            <li key={a._id} className="py-3 text-sm flex flex-wrap items-start gap-2">
              <div className="mr-auto min-w-0"><b className="text-slate-800">{a.name}</b><p className="text-slate-700 break-words">{a.text}</p>{a.status !== "open" && <p className="text-xs text-slate-500">{a.status === "accepted" ? "Accepted" : "Not accepted"} by {a.answeredBy}: {a.answer}</p>}</div>
              {a.status === "open" && can.answer && <>
                <button className={btnSmall} onClick={() => setAsk({ name: "answer", body: { appeal: a._id, accept: false }, title: "The figures are right", message: "The month goes on as it is.", reasonLabel: "Answer", reasonRequired: true, confirmLabel: "Send answer" })}>Figures are right</button>
                <button className={btnSmall} onClick={() => setAsk({ name: "answer", body: { appeal: a._id, accept: true }, title: "Accept the question?", message: "The month opens again so the accountant can correct it.", reasonLabel: "Answer", reasonRequired: true, confirmLabel: "Accept" })}>Accept</button>
              </>}
            </li>
          ))}</ul>
        </Card>
      )}
      {doc?.log?.length > 0 && <Card title="History"><ul className="text-xs text-slate-600 space-y-1.5">{[...doc.log].reverse().map((l, i) => <li key={i}>{dateText(l.at)}, {l.name}: {l.action}{l.note ? ` (${l.note})` : ""}</li>)}</ul></Card>}
      {panel === "reconcile" && <Reconcile data={data} busy={action.isPending} onClose={() => setPanel(null)} onSend={(body) => run("reconcile", body)} />}
      {panel === "approve" && <Approve data={data} employees={setup.data.options.employees} busy={action.isPending} onClose={() => setPanel(null)} onSend={(body) => run("approve", body)} />}
      <ConfirmModal isOpen={Boolean(ask)} onClose={() => setAsk(null)} busy={action.isPending} {...ask} onConfirm={(note) => run(ask.name, { ...ask.body, note })} />
    </div>
  );
};

export default Month;
