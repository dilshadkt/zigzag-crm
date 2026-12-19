import React from "react";
import { FiArrowDownLeft, FiArrowUpRight, FiCheckCircle } from "react-icons/fi";
import { fmtMoney } from "../utils/format";
import { useAccountsContext } from "../context";

/**
 * A party's balance is one signed number from the API: positive means they owe
 * us (receivable, green), negative means we owe them (payable, red).
 */
export const balanceKind = (balance) => {
  const n = Number(balance) || 0;
  if (n > 0.009) return "receivable";
  if (n < -0.009) return "payable";
  return "settled";
};

const KINDS = {
  receivable: { label: "To receive", text: "text-emerald-600", box: "bg-emerald-50 border-emerald-100", icon: FiArrowDownLeft, hint: "This party owes you" },
  payable: { label: "To pay", text: "text-red-600", box: "bg-red-50 border-red-100", icon: FiArrowUpRight, hint: "You owe this party" },
  settled: { label: "Settled", text: "text-slate-500", box: "bg-slate-50 border-slate-100", icon: FiCheckCircle, hint: "Nothing owed either way" },
};

/** Amount for a table cell: green when receivable, red when payable. */
export const BalanceCell = ({ balance }) => {
  const { symbol } = useAccountsContext();
  const kind = balanceKind(balance);
  // Staff and investors carry no balance here
  if (balance == null || kind === "settled") return <span className="text-slate-300">—</span>;
  return (
    <div className="text-right">
      <p className={`font-semibold tabular-nums ${KINDS[kind].text}`}>{fmtMoney(Math.abs(balance), symbol)}</p>
      <p className={`text-[11px] ${KINDS[kind].text}`}>{KINDS[kind].label}</p>
    </div>
  );
};

/** Banner shown when a party is opened. */
export const PartyBalanceBanner = ({ balance, className = "" }) => {
  const { symbol } = useAccountsContext();
  const kind = balanceKind(balance);
  const { label, text, box, icon: Icon, hint } = KINDS[kind];
  return (
    <div className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${box} ${className}`} role="status" aria-label={`Party balance: ${label}`}>
      <div className="flex items-center gap-3">
        <span className={`w-9 h-9 rounded-full bg-white flex items-center justify-center ${text}`}><Icon className="w-4 h-4" /></span>
        <div>
          <p className="text-xs font-semibold text-slate-500">Party balance</p>
          <p className={`text-xs ${text}`}>{label} · {hint}</p>
        </div>
      </div>
      <p className={`text-xl font-bold tabular-nums ${text}`}>{kind === "settled" ? fmtMoney(0, symbol) : fmtMoney(Math.abs(balance), symbol)}</p>
    </div>
  );
};
