import React, { useState } from "react";
import { FiPlus } from "react-icons/fi";
import { ConfirmModal, EmptyState, ErrorState, Spinner, StatusBadge, btnGhost, btnPrimary, btnSmall } from "../accounts/components/ui";
import { fmtMoney } from "../accounts/utils/format";
import { Note } from "../kpi/components";
import { ITEM_STATUS, UNITS, families, monthText, thisMonth } from "../kpi/utils";
import { useAddTelecallerRule, useIncentiveSetup, useRuleAction } from "./api";
import RuleForm from "./RuleForm";

const pays = (r) => `${r.kind === "fixed" ? fmtMoney(r.amount || 0) : r.kind === "percent" ? `${r.percent ?? "?"}%` : `Slabs ${r.tiers.map((t) => `${t.percent ?? "?"}%`).join(" / ")}`} ${r.trigger === "closing" ? "for each closing" : "of each payment received"}`;

const Rules = () => {
  const { data: setup, isLoading, isError, error, refetch } = useIncentiveSetup();
  const [editing, setEditing] = useState(null);
  const [ask, setAsk] = useState(null);
  const action = useRuleAction();
  const telecaller = useAddTelecallerRule();
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const { access, options, rules } = setup;
  const nameIn = (list, ids) => ids.map((id) => list.find((x) => x._id === id)?.name).filter(Boolean);
  const who = (r) => [...r.positions, ...nameIn(options.employees, r.employees)].join(", ") || "Nobody chosen yet";
  const what = (r) => [r.division && UNITS[r.division], r.feePlan && (r.feePlan === "full" ? "Paid in full" : "Instalments"), ...nameIn(options.courses, r.courses), ...nameIn(options.projects, r.projects), r.service && `"${r.service}"`, r.milestone > 0 && `after ${r.milestone}% is collected`, r.capSale && `up to ${fmtMoney(r.capSale)} a sale`, r.capMonth && `up to ${fmtMoney(r.capMonth)} a month`].filter(Boolean).join(" · ") || "All sales";
  const run = (id, name, data) => action.mutate({ id, action: name, data }, { onSuccess: () => setAsk(null) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Note>One sale earns under one rule for each person. A rule for the person comes first, then the one that names the course, client or service.</Note>
        {access.configure && <div className="flex gap-2">
          {!rules.some((r) => r.name === "Telecaller closing") && <button className={btnGhost} disabled={telecaller.isPending} onClick={() => telecaller.mutate()}>Add ₹800 telecaller rule</button>}
          <button className={btnPrimary} onClick={() => setEditing({})}><FiPlus /> New rule</button>
        </div>}
      </div>
      {!rules.length ? <EmptyState title="No commission rules" text="Nobody earns a commission until a rule is approved." /> : (
        <ul className="space-y-3">
          {families(rules).map(({ family, shown: r, draft, current, state }) => (
            <li key={family} className="border border-slate-100 rounded-2xl p-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-800 flex flex-wrap items-center gap-2">{r.name} <StatusBadge status={state} map={ITEM_STATUS} /></p>
                <p className="text-sm text-slate-700 mt-1">{pays(r)}</p>
                <p className="text-xs text-slate-500 mt-1">{who(r)}</p>
                <p className="text-xs text-slate-500">{what(r)}</p>
                <p className="text-xs text-slate-500">From {monthText(r.effectiveFrom)}, version {r.version}{draft && current ? `. Version ${current.version} is still in use` : ""}</p>
                {r.status === "rejected" && <p className="text-xs text-red-600 mt-1">{r.log.at(-1)?.note}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {access.configure && !(current?.archived && !draft) && <button className={btnSmall} onClick={() => setEditing({ rule: r })}>Change</button>}
                {access.configure && draft && <button className={btnSmall} onClick={() => setAsk({ id: draft._id, name: "delete", title: "Delete this draft?", confirmLabel: "Delete", danger: true })}>Delete draft</button>}
                {access.approve && !draft && current && !current.archived && <button className={btnSmall} onClick={() => setAsk({ id: current._id, name: "archive", title: `Stop ${r.name}?`, message: "It earns nothing from this month on. Approved months stay.", confirmLabel: "Stop", danger: true, reasonLabel: "Reason" })}>Stop</button>}
                {access.configure && draft && draft.status !== "review" && <button className={btnPrimary} disabled={action.isPending} onClick={() => run(draft._id, "submit")}>Send for approval</button>}
                {access.approve && draft?.status === "review" && <>
                  <button className={btnGhost} onClick={() => setAsk({ id: draft._id, name: "decide", title: `Send ${r.name} back?`, confirmLabel: "Send back", danger: true, reasonLabel: "Reason", reasonRequired: true })}>Send back</button>
                  <button className={btnPrimary} disabled={action.isPending} onClick={() => run(draft._id, "decide", { approve: true })}>Approve</button>
                </>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <RuleForm rule={editing.rule} setup={setup} onClose={() => setEditing(null)} />}
      <ConfirmModal isOpen={Boolean(ask)} onClose={() => setAsk(null)} busy={action.isPending} {...ask} onConfirm={(note) => run(ask.id, ask.name, ask.name === "archive" ? { note, effectiveFrom: setup.lastApproved >= thisMonth() ? setup.dueMonth : thisMonth() } : { approve: false, note })} />
    </div>
  );
};

export default Rules;
