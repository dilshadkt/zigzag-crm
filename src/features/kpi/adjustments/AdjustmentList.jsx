import React, { useState } from "react";
import { ConfirmModal, StatusBadge, btnDanger, btnGhost, btnPrimary } from "../../accounts/components/ui";
import { useAdjustmentAction } from "../api";
import { ADJUSTMENT_STATUS, SOURCES, dateText, todayKey } from "../utils";
import { Appeals } from "../reviews/ReviewDrawer";

const change = (a) => (a.type === "points" ? `${a.points > 0 ? "+" : ""}${a.points} points` : a.type === "metric" ? `${a.metricName}: ${a.value}` : `${a.metricName}: without "${a.eventTitle}"`);
const ASK = {
  reject: { title: "Reject this adjustment?", confirmLabel: "Reject", reasonLabel: "Reason", reasonRequired: true, danger: true },
  reverse: { title: "Reverse this adjustment?", message: "The entry stays in the history. Its points are taken back with a second entry.", confirmLabel: "Reverse", reasonLabel: "Reason", reasonRequired: true, danger: true },
  withdraw: { title: "Withdraw this adjustment?", confirmLabel: "Withdraw" },
  appeal: { title: "Appeal this adjustment", confirmLabel: "Send appeal", reasonLabel: "What is wrong", reasonRequired: true },
  accept: { title: "Accept the appeal?", message: "The adjustment is reversed.", confirmLabel: "Accept", reasonLabel: "Answer", reasonRequired: true },
  refuse: { title: "Reject the appeal?", confirmLabel: "Reject", reasonLabel: "Answer", reasonRequired: true, danger: true },
};

/** `mine`: the employee's own page, where they can appeal. */
const AdjustmentList = ({ rows, mine = false, categories = [] }) => {
  const [ask, setAsk] = useState(null);
  const action = useAdjustmentAction();
  const names = Object.fromEntries(categories.map((c) => [c.key, c.name]));
  const run = (id, name, data) => action.mutate({ id, action: name, data }, { onSuccess: () => setAsk(null) });
  const confirm = (text) => {
    const { id, name } = ask;
    if (name === "reject") run(id, "decide", { approve: false, note: text });
    else if (name === "appeal") run(id, "appeal", { text });
    else if (name === "accept" || name === "refuse") run(id, "answer", { accept: name === "accept", note: text });
    else run(id, name, { note: text });
  };
  const score = (x) => x?.score ?? x?.provisional;
  return (
    <ul className="space-y-2">
      {rows.map((a) => {
        const button = (name, label, cls) => <button className={cls} disabled={action.isPending} onClick={() => setAsk({ id: a._id, name })}>{label}</button>;
        const open = a.appeals?.some((x) => x.status === "open");
        return (
          <li key={a._id} className="border border-slate-100 rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {!mine && <p className="text-sm font-bold text-slate-800">{a.employeeName}</p>}
                <p className={`text-sm font-semibold break-words ${a.points < 0 ? "text-red-600" : "text-slate-800"}`}>{change(a)}</p>
                <p className="text-sm text-slate-700 mt-1 break-words">{a.reason}</p>
                <p className="text-xs text-slate-500 mt-1 break-words">{[dateText(`${a.day}T12:00:00+05:30`), names[a.category], SOURCES[a.source], `proposed by ${a.proposerName}`].filter(Boolean).join(" · ")}</p>
                <p className="text-xs text-slate-500 break-words">Evidence: {/^https?:\/\//.test(a.evidence) ? <a className="text-[#3F8CFF] break-all" href={a.evidence} target="_blank" rel="noreferrer">{a.evidence}</a> : a.evidence}</p>
                {!mine && a.before && a.after && <p className="text-xs text-slate-500">When proposed: {a.type === "points" ? `points ${a.before.points} → ${a.after.points}, ` : ""}KPI {score(a.before) ?? "–"} → {score(a.after) ?? "–"}</p>}
                {a.deciderName && <p className="text-xs text-slate-500">{ADJUSTMENT_STATUS[a.status].label} · decided by {a.deciderName}{a.decisionNote && `: ${a.decisionNote}`}</p>}
              </div>
              <StatusBadge status={a.status} map={ADJUSTMENT_STATUS} />
            </div>
            {a.appeals?.length > 0 && <div className="mt-3 space-y-2"><Appeals appeals={a.appeals}>{!mine && a.canReverse && <div className="flex gap-2 mt-3">{button("refuse", "Reject", btnGhost)}{button("accept", "Accept", btnPrimary)}</div>}</Appeals></div>}
            <div className="flex flex-wrap gap-2 mt-3 empty:hidden">
              {a.canDecide && button("reject", "Reject", btnGhost)}
              {a.canDecide && <button className={btnPrimary} disabled={action.isPending} onClick={() => run(a._id, "decide", { approve: true })}>Approve</button>}
              {a.canWithdraw && button("withdraw", "Withdraw", btnGhost)}
              {a.canReverse && !open && button("reverse", "Reverse", btnDanger)}
              {mine && a.status === "approved" && !open && a.appealUntil >= todayKey() && button("appeal", `Appeal (until ${dateText(`${a.appealUntil}T12:00:00+05:30`)})`, btnGhost)}
            </div>
          </li>
        );
      })}
      <ConfirmModal isOpen={Boolean(ask)} onClose={() => setAsk(null)} busy={action.isPending} {...ASK[ask?.name]} onConfirm={confirm} />
    </ul>
  );
};

export default AdjustmentList;
