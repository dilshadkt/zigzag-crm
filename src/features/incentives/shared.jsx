import React from "react";
import { StatusBadge, Table } from "../accounts/components/ui";
import { fmtMoney } from "../accounts/utils/format";
import { dateText, monthText } from "../kpi/utils";

export const MONTH_STATUS = {
  open: { label: "Open", cls: "bg-slate-100 text-slate-600" },
  reconciled: { label: "Checked, waiting for review", cls: "bg-amber-50 text-amber-700" },
  reviewed: { label: "Reviewed, waiting for approval", cls: "bg-[#ECF3FF] text-[#2f6fd6]" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
};
export const MODE = { preview: { label: "Preview only", cls: "bg-amber-50 text-amber-700" }, live: { label: "Live", cls: "bg-emerald-50 text-emerald-700" } };

/** Money that can be below zero. */
export const Money = ({ value }) => <span className={value < 0 ? "text-red-600" : ""}>{value < 0 ? "−" : ""}{fmtMoney(Math.abs(value))}</span>;

/** What each commission line is made of. `names`: show whose it is. */
export const Lines = ({ lines, names }) => (
  <Table dense rowKey={(l) => `${l.sale}${l.payment}${l.employee}${l.type}${l.from || ""}`} rows={lines} empty={<p className="text-sm text-slate-500 text-center py-8">No commission in this month</p>} columns={[
    ...(names ? [{ key: "who", title: "Person", render: (l) => names[l.employee] || "" }] : []),
    { key: "sale", title: "Sale", render: (l) => <>{l.customer}<span className="block text-xs text-slate-500">{l.title}</span></> },
    { key: "why", title: "For", render: (l) => <>{l.type === "correction" ? l.why : l.trigger === "closing" ? "Closing" : "Payment received"}<span className="block text-xs text-slate-500">{l.type === "correction" ? `Correction of ${monthText(l.from)}` : [l.ruleName, dateText(`${l.day}T12:00:00Z`), l.share < 100 && `${l.share}% share`, l.capped && "limit reached"].filter(Boolean).join(" · ")}</span></> },
    { key: "base", title: "Counted on", align: "right", className: "hidden sm:table-cell", render: (l) => (l.type === "correction" || l.kind === "fixed" ? "–" : fmtMoney(l.base)) },
    { key: "amount", title: "Amount", align: "right", render: (l) => <Money value={l.amount} /> },
  ]} />
);

export const ModeBadge = ({ pilot }) => <StatusBadge status={pilot ? "preview" : "live"} map={MODE} />;
