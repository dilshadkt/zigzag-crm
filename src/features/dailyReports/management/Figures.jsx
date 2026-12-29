import React from "react";
import { FiLock } from "react-icons/fi";
import { count } from "../utils";
import { valueText } from "./utils";

const Metric = ({ m }) => {
  const compared = m.previous !== undefined && m.previous !== null && m.value !== null;
  const change = compared ? m.value - m.previous : 0;
  const better = change !== 0 && m.good ? (change > 0) === (m.good === "up") : null;
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${m.warn ? "border-amber-200 bg-amber-50/60" : "border-slate-100"}`}>
      <p className="text-[11px] font-semibold text-slate-500">{m.label}</p>
      <p className={`text-lg font-bold ${m.value === null ? "text-slate-400 !text-sm" : m.warn ? "text-amber-800" : "text-slate-800"}`}>{valueText(m.value, m.unit)}</p>
      {m.previous !== undefined && (
        <p className={`text-[11px] ${better === true ? "text-emerald-700" : better === false ? "text-red-600" : "text-slate-500"}`}>
          {better !== null && (better ? "Better, " : "Worse, ")}before {m.previous === null ? "no data" : valueText(m.previous, m.unit)}
        </p>
      )}
    </div>
  );
};

/** The figures the CRM filled in, section by section. */
const Figures = ({ figures, open = false }) => (
  <div className="space-y-3">
    {figures.map((s) => (
      <section key={s.key} className="rounded-2xl border border-slate-200 p-4" data-testid={`figures-${s.key}`}>
        <h4 className="text-sm font-bold text-slate-800">{s.label}</h4>
        {s.hidden ? (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><FiLock /> In the report, but your role can&apos;t see these figures.</p>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">{s.metrics.map((m) => <Metric key={m.key} m={m} />)}</div>
            {s.note && <p className="mt-2 text-[11px] text-slate-500">{s.note}</p>}
            {s.tables.map((t) => (
              <details key={t.title} className="mt-2" open={open || undefined}>
                <summary className="cursor-pointer text-xs font-semibold text-slate-600">{t.title} ({t.rows.length + (t.more || 0)})</summary>
                <div className="overflow-x-auto mt-1">
                  <table className="w-full text-xs">
                    <thead><tr className="text-left text-slate-500 border-b border-slate-100">{t.columns.map((c) => <th key={c} className="py-1.5 pr-3 font-semibold whitespace-nowrap">{c}</th>)}</tr></thead>
                    <tbody>{t.rows.map((row, i) => <tr key={i} className="border-b border-slate-50 align-top">{row.map((cell, j) => <td key={j} className="py-1.5 pr-3 text-slate-700 break-words">{typeof cell === "number" ? cell.toLocaleString("en-IN") : cell ?? ""}</td>)}</tr>)}</tbody>
                  </table>
                </div>
                {t.more > 0 && <p className="text-[11px] text-slate-500 mt-1">and {count(t.more, "more row")}</p>}
              </details>
            ))}
          </>
        )}
      </section>
    ))}
  </div>
);

export default Figures;
