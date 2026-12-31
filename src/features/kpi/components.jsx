import React from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { btnSmall } from "../accounts/components/ui";
import { monthText, shiftMonth, thisMonth } from "./utils";

export const MonthPicker = ({ value, onChange }) => (
  <div className="flex items-center gap-1">
    <button type="button" className={`${btnSmall} !px-2`} onClick={() => onChange(shiftMonth(value, -1))} aria-label="Previous month"><FiChevronLeft /></button>
    <span className="text-sm font-semibold text-slate-700 w-20 text-center">{monthText(value)}</span>
    <button type="button" className={`${btnSmall} !px-2`} disabled={value >= thisMonth()} onClick={() => onChange(shiftMonth(value, 1))} aria-label="Next month"><FiChevronRight /></button>
  </div>
);

export const Note = ({ children, tone = "blue" }) => (
  <p className={`text-xs rounded-xl px-3 py-2.5 ${tone === "amber" ? "bg-amber-50 text-amber-800" : "bg-[#F0F6FF] text-slate-600"}`}>{children}</p>
);

export const Box = ({ label, value, sub, tone = "text-slate-900" }) => (
  <div className="border border-slate-100 rounded-2xl px-4 py-3">
    <p className="text-xs text-slate-500">{label}</p>
    <p className={`text-xl font-bold tabular-nums mt-0.5 ${tone}`}>{value}</p>
    {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
  </div>
);

export const Donut = ({ value, size = 128 }) => {
  const known = value !== null && value !== undefined;
  const r = 52;
  const round = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" role="img" aria-label={known ? `${value} out of 100` : "No score yet"}>
      <circle cx="64" cy="64" r={r} fill="none" stroke="#E8EEF8" strokeWidth="12" />
      {known && value > 0 && <circle cx="64" cy="64" r={r} fill="none" stroke="#3F8CFF" strokeWidth="12" strokeDasharray={`${(Math.min(100, value) / 100) * round} ${round}`} transform="rotate(-90 64 64)" />}
      <text x="64" y="66" textAnchor="middle" className="fill-slate-900" fontSize={known ? 26 : 20} fontWeight="700">{known ? value : "–"}</text>
      <text x="64" y="84" textAnchor="middle" className="fill-slate-500" fontSize="11">/100</text>
    </svg>
  );
};

/** The whole score, and how much each role adds to it. */
export const Combined = ({ card, title = "Combined score" }) => {
  const final = card.score !== null;
  const value = card.score ?? card.provisional;
  return (
    <div>
      <div className="flex items-center gap-5">
        <Donut value={value} />
        <div>
          <p className="text-base font-bold text-slate-800">{title}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {card.locked ? "Final and locked" : final ? (card.over ? "Complete, not locked yet" : "So far this month") : value === null ? "Nothing to score yet" : `Provisional: ${card.pending} KPI${card.pending === 1 ? "" : "s"} pending`}
          </p>
          {!card.over && <p className="text-[11px] text-slate-500 mt-1">Targets are for the days worked so far</p>}
        </div>
      </div>
      <ul className="mt-5 space-y-3">
        {card.roles.map((r) => {
          const own = r.score ?? r.provisional;
          return (
            <li key={`${r.template}-${r.division}`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-slate-800 truncate">{r.name}</span>
                <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">{r.na ? "Does not apply this month" : own === null ? "–" : `${own} × ${r.percent}% = ${r.weighted}`}</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8EEF8] mt-1 overflow-hidden"><div className="h-full bg-[#3F8CFF] rounded-full" style={{ width: `${Math.min(100, own || 0)}%` }} /></div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
