import React, { useState } from "react";
import { DIVISIONS, STAFF_TYPES, divisionLabel, divisionOf, fmtMoney, round2, splitOf } from "../utils/format";
import { SegmentedTabs, selectCls } from "./ui";

/** Which department a record belongs to. Pass `split` for one shared by both. */
export const DivisionBadge = ({ value, split }) => {
  const shared = splitOf({ split });
  if (shared) {
    const pct = (n) => `${Math.round(n * 100) / 100}%`;
    return (
      <span className="inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700" title="Shared between both departments" data-split="true">
        Agency {pct(shared.agency)} · Academy {pct(shared.academy)}
      </span>
    );
  }
  const division = divisionOf({ division: value });
  return (
    <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold ${division === "academy" ? "bg-violet-50 text-violet-700" : "bg-sky-50 text-sky-700"}`}>
      {divisionLabel(division)}
    </span>
  );
};

/** Choose the department while recording something. */
export const DivisionSelect = ({ value, onChange, disabled }) => (
  <select className={selectCls} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label="Department">
    {DIVISIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
  </select>
);

const BOTH = "both";
const clampPct = (n) => Math.min(Math.max(Number.isFinite(n) ? n : 0, 0), 100);
const round4 = (n) => Math.round(n * 10000) / 10000;

/**
 * Choose the department of a bill or payment: Agency, Academy, or both with a share
 * for each, as a percentage or as an amount of `total` (the two stay in step).
 * `value` is { division, split } where split is null or { agency, academy }.
 */
export const DepartmentField = ({ value, onChange, total = 0, symbol = "₹", disabled = false }) => {
  // "Both" stays chosen while a share is empty or 0, until a single department is picked
  const split = value.split ? { agency: Number(value.split.agency) || 0, academy: Number(value.split.academy) || 0 } : null;
  const [typing, setTyping] = useState(null); // what is being typed, so "33." is not tidied away
  const money = Number(total) || 0;

  const choose = (next) => {
    if (next === BOTH) onChange({ division: value.division, split: split || { agency: 50, academy: 50 } });
    else onChange({ division: next, split: null });
  };
  const setShare = (which, kind, raw) => {
    setTyping({ key: `${which}-${kind}`, raw });
    const n = Number(raw);
    const percent = kind === "percent" ? n : money > 0 ? (n / money) * 100 : 0;
    const mine = round4(clampPct(percent));
    onChange({ division: value.division, split: { [which]: mine, [which === "agency" ? "academy" : "agency"]: round4(100 - mine) } });
  };
  const shown = (which, kind) => {
    if (typing?.key === `${which}-${kind}`) return typing.raw;
    const percent = split[which];
    return kind === "percent" ? String(percent) : String(round2((money * percent) / 100));
  };

  return (
    <div className="space-y-2" role="group" aria-label="Department">
      <select className={selectCls} value={split ? BOTH : value.division} disabled={disabled} onChange={(e) => choose(e.target.value)} aria-label="Department">
        {DIVISIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        <option value={BOTH}>Both: Agency and Academy</option>
      </select>
      {split && (
        <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 space-y-2">
          {DIVISIONS.map((d) => (
            <div key={d.value} className="grid grid-cols-[5.5rem_1fr_1fr] items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">{d.label}</span>
              <div className="flex items-center gap-1">
                <input type="number" min="0" max="100" step="any" disabled={disabled} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm" value={shown(d.value, "percent")} onChange={(e) => setShare(d.value, "percent", e.target.value)} onBlur={() => setTyping(null)} aria-label={`${d.label} percent`} />
                <span className="text-xs text-slate-400">%</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-slate-400">{symbol}</span>
                <input type="number" min="0" step="any" disabled={disabled || money <= 0} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm" value={shown(d.value, "amount")} onChange={(e) => setShare(d.value, "amount", e.target.value)} onBlur={() => setTyping(null)} aria-label={`${d.label} amount`} />
              </div>
            </div>
          ))}
          <p className="text-[11px] text-slate-500">
            {money > 0 ? `Shares of ${fmtMoney(money, symbol)}. ` : "Enter the amount to share it by value. "}Changing one share adjusts the other, so they always add up to 100%.
          </p>
        </div>
      )}
    </div>
  );
};

/** View one department, or all of them (""). */
export const DivisionFilter = ({ value, onChange }) => (
  <div role="group" aria-label="Department">
    <SegmentedTabs value={value} onChange={onChange} tabs={[{ value: "", label: "All" }, ...DIVISIONS]} />
  </div>
);

/** Permanent staff or intern, told apart at a glance. */
export const StaffTypeBadge = ({ type }) => {
  const t = STAFF_TYPES[type] || STAFF_TYPES.permanent;
  return <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold ${t.cls}`}>{t.label}</span>;
};
