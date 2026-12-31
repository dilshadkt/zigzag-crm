import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiPlus, FiX } from "react-icons/fi";
import { Card, ConfirmModal, Drawer, EmptyState, ErrorState, Field, Spinner, StatusBadge, Table, btnGhost, btnPrimary, btnSmall, inputCls } from "../accounts/components/ui";
import { fmtMoney } from "../accounts/utils/format";
import { MonthPicker } from "../kpi/components";
import { dateText, monthText, sumOf } from "../kpi/utils";
import { useBulkSales, useCheckPayment, useIncentiveSetup, useRefund, useSales, useSetOwners } from "./api";

const STATE = {
  cleared: { label: "Cleared", cls: "bg-emerald-50 text-emerald-700" },
  held: { label: "Not cleared", cls: "bg-red-50 text-red-600" },
  unchecked: { label: "To check", cls: "bg-amber-50 text-amber-700" },
};
const day = (key) => dateText(`${key}T12:00:00Z`);

const Owners = ({ sale, employees }) => {
  const start = sale.splits.length ? sale.splits : [{ employee: employees.some((e) => e._id === sale.suggested) ? sale.suggested : "", percent: 100 }];
  const [rows, setRows] = useState(start);
  const save = useSetOwners();
  const row = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const total = sumOf(rows, (r) => r.percent);
  // Someone who left keeps their name on the sale
  const options = [...employees, ...rows.filter((r) => r.employee && !employees.some((e) => e._id === r.employee)).map((r) => ({ _id: r.employee, name: "Former employee" }))];
  return (
    <Card title="Who made this sale" subtitle={sale.none ? "Marked as no commission" : !sale.splits.length && start[0].employee ? "Suggested from the lead's owner" : undefined}>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2 mb-2">
          <select className={inputCls} aria-label={`Person ${i + 1}`} value={r.employee} onChange={(e) => row(i, { employee: e.target.value })}><option value="">Choose</option>{options.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}</select>
          <input type="number" min="0" max="100" aria-label={`Share ${i + 1} in percent`} className={`${inputCls} !w-24`} value={r.percent} onChange={(e) => row(i, { percent: e.target.value })} />
          <span className="text-sm text-slate-500">%</span>
          {rows.length > 1 && <button className={`${btnSmall} !px-2`} aria-label={`Remove person ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><FiX /></button>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <button className={btnSmall} onClick={() => setRows([...rows, { employee: "", percent: Math.max(0, 100 - total) }])}><FiPlus /> Share with someone</button>
        <span className={`text-xs ${total === 100 ? "text-slate-500" : "text-red-600"}`}>{total}% of 100%</span>
        <button className={`${btnGhost} ml-auto`} disabled={save.isPending || sale.none} onClick={() => save.mutate({ sale, data: { none: true } })}>No commission</button>
        <button className={btnPrimary} disabled={save.isPending || total !== 100 || rows.some((r) => !r.employee)} onClick={() => save.mutate({ sale, data: { splits: rows } })}>Save</button>
      </div>
    </Card>
  );
};

const Payments = ({ sale, can, today }) => {
  const check = useCheckPayment();
  const refund = useRefund();
  const [days, setDays] = useState({});
  const [holding, setHolding] = useState(null);
  const [form, setForm] = useState(null);
  return (
    <>
      <Card title="Payments">
        <ul className="divide-y divide-slate-100">
          {sale.receipts.map((r) => (
            <li key={r.id} className="py-3 flex flex-wrap items-center gap-2 text-sm">
              <div className="mr-auto"><b className="text-slate-800">{fmtMoney(r.amount)}</b> <StatusBadge status={r.state} map={STATE} /><p className="text-xs text-slate-500">{[`Paid ${day(r.day)}`, r.method?.replace("_", " "), r.reference, r.clearedOn && r.clearedOn !== r.day && `cleared ${day(r.clearedOn)}`, r.history && "before incentives started", r.changed && "changed after it was checked", r.note].filter(Boolean).join(" · ")}</p></div>
              {can && !r.history && r.state !== "cleared" && <>
                <input type="date" aria-label="Day it cleared" className={`${inputCls} !w-auto !py-1.5`} min={r.day} max={today} value={days[r.id] || r.day} onChange={(e) => setDays({ ...days, [r.id]: e.target.value })} />
                <button className={btnSmall} disabled={check.isPending} onClick={() => check.mutate({ sale, data: { payment: r.id, status: "cleared", clearedOn: days[r.id] || r.day } })}>Cleared</button>
              </>}
              {can && !r.history && r.state !== "held" && <button className={btnSmall} onClick={() => setHolding(r)}>Not cleared</button>}
            </li>
          ))}
          {!sale.receipts.length && <li className="py-3 text-sm text-slate-500">No payments</li>}
        </ul>
      </Card>
      <Card title="Given back" subtitle="Its commission is taken off a later incentive, never the salary" actions={can && <button className={btnSmall} onClick={() => setForm({ amount: "", day: today, reason: "" })}><FiPlus /> Refund</button>}>
        <ul className="divide-y divide-slate-100 text-sm">
          {sale.refunds.map((r) => <li key={r._id} className="py-2 flex items-center gap-2"><span className="mr-auto"><b>{fmtMoney(r.amount)}</b> <span className="text-xs text-slate-500">{day(r.day)}, {r.reason}</span></span>{can && <button className={btnSmall} disabled={refund.isPending} onClick={() => refund.mutate({ sale, remove: r._id })}>Remove</button>}</li>)}
          {!sale.refunds.length && !form && <li className="text-slate-500">Nothing</li>}
        </ul>
        {form && (
          <div className="space-y-3 mt-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" required><input type="number" min="0" step="any" className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
              <Field label="Day" required><input type="date" max={today} className={inputCls} value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} /></Field>
            </div>
            <Field label="Reason" required hint="This does not record the money going out. Do that in Accounts."><input className={inputCls} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
            <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setForm(null)}>Cancel</button><button className={btnPrimary} disabled={refund.isPending || !(form.amount > 0) || !form.reason.trim()} onClick={() => refund.mutate({ sale, data: form }, { onSuccess: () => setForm(null) })}>Save refund</button></div>
          </div>
        )}
      </Card>
      <ConfirmModal isOpen={Boolean(holding)} onClose={() => setHolding(null)} busy={check.isPending} title="Payment not cleared?" message="It earns nothing until it clears." reasonLabel="Reason" reasonRequired confirmLabel="Not cleared" onConfirm={(note) => check.mutate({ sale, data: { payment: holding.id, status: "held", note } }, { onSuccess: () => setHolding(null) })} />
    </>
  );
};

/** Who made each sale, and which payments really arrived. */
const Sales = () => {
  const [params, setParams] = useSearchParams();
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState("todo");
  const [chosen, setChosen] = useState([]);
  const [open, setOpen] = useState(null);
  const [noneAsk, setNoneAsk] = useState(false);
  const setup = useIncentiveSetup();
  const month = params.get("month") || setup.data?.dueMonth || undefined;
  const { data, isLoading, isError, error, refetch } = useSales({ month, q: q || undefined });
  const bulk = useBulkSales();
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed.trim()), 400);
    return () => clearTimeout(timer);
  }, [typed]);
  useEffect(() => setChosen([]), [month, q, show]);
  if (isLoading || setup.isLoading) return <Spinner />;
  if (isError || setup.isError) return <ErrorState error={error || setup.error} onRetry={refetch} />;
  const { access, options } = setup.data;
  const names = Object.fromEntries(options.employees.map((e) => [e._id, e.name]));
  const todo = (s) => !s.none && (!s.splits.length || s.receipts.some((r) => r.state === "unchecked"));
  const rows = q || show === "all" ? data.sales : data.sales.filter(todo);
  const sale = data.sales.find((s) => s.key === open);
  const all = rows.length > 0 && chosen.length === rows.length;
  const run = (action, note) => bulk.mutate({ keys: chosen, action, month: data.month, note }, { onSuccess: () => { setChosen([]); setNoneAsk(false); } });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <MonthPicker value={data.month} onChange={(m) => setParams({ tab: "sales", month: m }, { replace: true })} />
        <select className={`${inputCls} !w-auto`} aria-label="Show" value={show} disabled={Boolean(q)} onChange={(e) => setShow(e.target.value)}><option value="todo">Still to do</option><option value="all">All of the month</option></select>
        <input className={`${inputCls} !w-64`} placeholder="Search any sale" aria-label="Search any sale" value={typed} onChange={(e) => setTyped(e.target.value)} />
        {chosen.length > 0 && <div className="flex gap-2 ml-auto">
          <button className={btnGhost} onClick={() => setNoneAsk(true)}>No commission ({chosen.length})</button>
          {access.reconcile && <button className={btnPrimary} disabled={bulk.isPending} onClick={() => run("clear")}>Payments cleared ({chosen.length})</button>}
        </div>}
      </div>
      <Table rows={rows} rowKey={(s) => s.key} onRowClick={(s) => setOpen(s.key)} empty={<EmptyState title={q ? "No sale found" : show === "todo" ? `Nothing left to do for ${monthText(data.month)}` : "No payments in this month"} />} columns={[
        { key: "pick", title: <input type="checkbox" aria-label="Choose all" checked={all} onChange={() => setChosen(all ? [] : rows.map((s) => s.key))} />, render: (s) => <input type="checkbox" aria-label={`Choose ${s.customer}`} checked={chosen.includes(s.key)} onClick={(e) => e.stopPropagation()} onChange={() => setChosen(chosen.includes(s.key) ? chosen.filter((k) => k !== s.key) : [...chosen, s.key])} /> },
        { key: "customer", title: "Sale", render: (s) => <><span className="font-semibold text-slate-800">{s.customer}</span>{s.cancelled && <span className="ml-2 text-xs text-red-600">{s.cancelled}</span>}<span className="block text-xs text-slate-500">{s.title}</span></> },
        { key: "who", title: "Sold by", render: (s) => (s.none ? <span className="text-slate-500">No commission</span> : s.splits.length ? s.splits.map((x) => `${names[x.employee] || "Former employee"}${x.percent < 100 ? ` ${x.percent}%` : ""}`).join(", ") : <span className="text-amber-700">Choose a person</span>) },
        { key: "state", title: "Payments", render: (s) => (s.receipts.filter((r) => r.state === "unchecked").length ? <StatusBadge status="unchecked" map={STATE} /> : s.receipts.some((r) => r.state === "held") ? <StatusBadge status="held" map={STATE} /> : <StatusBadge status="cleared" map={STATE} />) },
        { key: "paid", title: "Paid", align: "right", render: (s) => <>{fmtMoney(sumOf(s.receipts, (r) => r.amount))}<span className="block text-xs text-slate-500">of {fmtMoney(s.total)}</span></> },
      ]} />
      {sale && (
        <Drawer isOpen onClose={() => setOpen(null)} width="max-w-2xl" title={sale.customer} subtitle={`${sale.title}, ${fmtMoney(sale.total)}`}>
          <div className="space-y-4">
            <Owners key={JSON.stringify([sale.splits, sale.none])} sale={sale} employees={options.employees} />
            <Payments sale={sale} can={access.reconcile} today={data.today} />
            {sale.log.length > 0 && <Card title="History"><ul className="text-xs text-slate-600 space-y-1.5">{[...sale.log].reverse().map((l, i) => <li key={i}>{dateText(l.at)}, {l.name}: {l.action}{l.note ? ` (${l.note})` : ""}</li>)}</ul></Card>}
          </div>
        </Drawer>
      )}
      <ConfirmModal isOpen={noneAsk} onClose={() => setNoneAsk(false)} busy={bulk.isPending} title={`Mark ${chosen.length} as no commission?`} message="Nobody earns on these sales. Anyone already chosen on them is removed." reasonLabel="Reason" confirmLabel="No commission" onConfirm={(note) => run("none", note)} />
    </div>
  );
};

export default Sales;
