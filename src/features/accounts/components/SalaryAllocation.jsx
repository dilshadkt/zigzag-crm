import React, { useMemo, useState } from "react";
import { FiDownload, FiLock } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useSalaryAllocations, useSaveSalaryAllocations } from "../hooks/useAccounts";
import { currentMonthKey, downloadCsv, fmtDate, fmtMoney, monthLabel, round2 } from "../utils/format";
import { Card, EmptyState, ErrorState, Field, Spinner, StatCard, Table, btnGhost, btnPrimary, inputCls } from "./ui";

const totalOf = (shares) => round2(Object.values(shares).reduce((sum, v) => sum + (Number(v) || 0), 0));

const Employee = ({ e }) => (
  <div>
    <p className="font-semibold text-slate-800">{e.name}</p>
    <p className="text-xs text-slate-400">{e.position || "—"}</p>
  </div>
);

/** Payroll > Salary allocation: what part of each salary every business unit pays, month by month. */
const SalaryAllocation = () => {
  const { symbol, permissions } = useAccountsContext();
  const [month, setMonth] = useState(currentMonthKey);
  const [edits, setEdits] = useState({}); // employee id -> { agency: "60", academy: "40" }
  const q = useSalaryAllocations(month);
  const save = useSaveSalaryAllocations();
  const d = q.data;
  const locked = d?.status === "approved";
  const canEdit = permissions.payrollEdit && !locked;

  const rows = useMemo(
    () =>
      (d?.employees || []).map((e) => {
        const shares = edits[e.employee] || e.shares;
        const changed = Object.keys(e.shares).some((unit) => Number(shares[unit]) !== e.shares[unit] || shares[unit] === "");
        return { ...e, now: shares, changed, total: totalOf(shares) };
      }),
    [d, edits]
  );
  const units = d?.units || [];
  const changed = rows.filter((r) => r.changed);
  const wrong = changed.filter((r) => r.total !== 100);
  const amount = (r, unit) => (r.cost * (Number(r.now[unit]) || 0)) / 100;
  const sum = (pick) => rows.reduce((total, r) => total + pick(r), 0);
  const estimated = rows.filter((r) => !["approved", "paid"].includes(r.payslip)).length;

  const changeMonth = (value) => {
    if (!value) return;
    if (changed.length && !window.confirm("Leave without saving the shares you changed?")) return;
    setEdits({});
    setMonth(value);
  };
  const setShare = (r, unit, value) => {
    const next = { ...r.now, [unit]: value };
    // With two units the other one follows, so the total stays at 100
    if (units.length === 2 && value !== "") {
      const other = units.find((u) => u.value !== unit).value;
      next[other] = round2(100 - Math.min(Math.max(Number(value) || 0, 0), 100));
    }
    setEdits((all) => ({ ...all, [r.employee]: next }));
  };
  const submit = async () => {
    try {
      await save.mutateAsync({ month, rows: changed.map((r) => ({ employee: r.employee, shares: r.now })) });
      setEdits({});
    } catch {
      // Already shown; what was typed stays
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Month" className="w-48">
          <input type="month" className={inputCls} value={month} max={currentMonthKey()} onChange={(e) => changeMonth(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <button
            className={btnGhost}
            disabled={!rows.length || changed.length > 0}
            title={changed.length ? "Save your changes first" : undefined}
            onClick={() => downloadCsv(`salary-allocation-${month}.csv`, [
              ["Employee", "Position", "Salary cost", "Basis", ...units.flatMap((u) => [`${u.label} %`, u.label])],
              ...rows.map((r) => [r.name, r.position, round2(r.cost), ["approved", "paid"].includes(r.payslip) ? "Payroll" : "Estimate", ...units.flatMap((u) => [r.shares[u.value], round2(amount(r, u.value))])]),
            ])}
          >
            <FiDownload /> Export CSV
          </button>
          {canEdit && (
            <button className={btnPrimary} disabled={!changed.length || wrong.length > 0 || save.isPending} onClick={submit}>
              {save.isPending ? "Saving…" : changed.length ? `Save ${changed.length} change${changed.length === 1 ? "" : "s"}` : "Save"}
            </button>
          )}
        </div>
      </div>

      {q.isLoading ? (
        <Spinner />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : (
        <>
          {locked && (
            <p className="flex items-center gap-2 text-xs text-slate-600 bg-slate-100 rounded-lg px-3 py-2">
              <FiLock className="shrink-0" /> {monthLabel(month, true)} is approved. Reopen it in Reports › Cost allocation to change these shares.
            </p>
          )}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Salary cost" value={fmtMoney(sum((r) => r.cost), symbol)} sub={estimated ? `${estimated} estimated, payroll not approved` : "from approved payroll"} />
            {units.map((u) => <StatCard key={u.value} label={`${u.label} pays`} value={fmtMoney(sum((r) => amount(r, u.value)), symbol)} />)}
            <StatCard label="Shared staff" value={rows.filter((r) => units.every((u) => Number(r.now[u.value]) < 100)).length} sub={`of ${rows.length}`} />
          </div>
          <Card padded={false}>
            <Table
              rows={rows}
              rowKey={(r) => r.employee}
              rowClassName={(r) => (r.changed ? "bg-blue-50/50" : "")}
              empty={<EmptyState title="Nobody on payroll" text="Set up salaries first." />}
              columns={[
                { key: "name", title: "Employee", render: (r) => <Employee e={r} /> },
                { key: "cost", title: "Salary cost", align: "right", render: (r) => <div><span className="font-semibold">{fmtMoney(r.cost, symbol)}</span>{!["approved", "paid"].includes(r.payslip) && <p className="text-[11px] text-slate-400">estimate</p>}</div> },
                ...units.map((u) => ({
                  key: u.value,
                  title: u.label,
                  align: "right",
                  render: (r) => (
                    <div className="inline-flex flex-col items-end">
                      {canEdit ? (
                        <span className="inline-flex items-center gap-1">
                          <input type="number" min="0" max="100" step="any" className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2 text-sm text-right" value={r.now[u.value]} onChange={(e) => setShare(r, u.value, e.target.value)} aria-label={`${u.label} share of ${r.name}, percent`} />
                          <span className="text-xs text-slate-400">%</span>
                        </span>
                      ) : (
                        <span className="font-semibold">{r.now[u.value]}%</span>
                      )}
                      <span className="mt-0.5 text-[11px] text-slate-500">{fmtMoney(amount(r, u.value), symbol)}</span>
                    </div>
                  ),
                })),
                { key: "from", title: "Set", render: (r) => (r.changed ? (r.total === 100 ? <span className="text-xs font-semibold text-[#3F8CFF]">Not saved</span> : <span className="text-xs font-semibold text-red-600">Adds up to {r.total}%</span>) : <span className="text-xs text-slate-500">{r.setIn ? (r.setIn === month ? "this month" : `since ${monthLabel(r.setIn)}`) : "by department"}</span>) },
              ]}
            />
          </Card>
          <p className="text-xs text-slate-500">
            A share holds from the month you set it in until you change it in a later month. Earlier months never change. Salary cost is the pay earned plus employer PF and ESI, the same figure Profit &amp; loss uses.
          </p>
          {d.history.length > 0 && (
            <Card title="Changes made for this month">
              <ul className="divide-y divide-slate-100">
                {d.history.map((h, i) => (
                  <li key={i} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
                    <span className="text-slate-700">{h.detail}</span>
                    <span className="text-xs text-slate-400">{[h.by, fmtDate(h.at)].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default SalaryAllocation;
