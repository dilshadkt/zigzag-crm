import React, { useState } from "react";
import { ConfirmModal, Drawer, Field, btnDanger, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { useAuth } from "../../../hooks/useAuth";
import { useItemAction } from "../api";
import { dateText, monthText, thisMonth } from "../utils";

export const MonthField = ({ value, onChange }) => (
  <Field label="Starts from" required hint="Older months keep the earlier version. Locked months never change.">
    <input type="month" className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} />
  </Field>
);

/** Send, approve, copy, archive or delete, whichever fits the version shown. */
export const ItemActions = ({ kind, row, access, label, onGone }) => {
  const { user } = useAuth();
  const action = useItemAction(kind);
  const [ask, setAsk] = useState(null);
  const { shown, draft, current } = row;
  const run = (id, name, data) => action.mutate({ id, action: name, data }, { onSuccess: () => { setAsk(null); if (name === "delete" && row.versions.length === 1) onGone?.(); } });
  const mine = [shown.createdBy, shown.submittedBy].map(String).includes(String(user?._id || user?.id));
  const canDecide = draft?.status === "review" && access.approve && (access.isAdmin || !mine);
  return (
    <>
      {access.configure && kind !== "allocations" && <button className={btnGhost} disabled={action.isPending} onClick={() => run(shown._id, "duplicate")}>Duplicate</button>}
      {access.configure && draft && <button className={btnDanger} disabled={action.isPending} onClick={() => setAsk({ name: "delete", id: draft._id, title: "Delete this draft?", message: "Approved versions stay.", confirmLabel: "Delete", danger: true })}>Delete draft</button>}
      {access.configure && !draft && current && !current.archived && <button className={btnDanger} disabled={action.isPending} onClick={() => setAsk({ name: "archive", id: current._id, title: `Archive ${label}?`, message: "It stops from this month. Older months and locked results keep it.", confirmLabel: "Archive", danger: true, reasonLabel: "Reason" })}>Archive</button>}
      {access.configure && draft && draft.status !== "review" && <button className={btnPrimary} disabled={action.isPending} onClick={() => run(draft._id, "submit")}>Submit for approval</button>}
      {canDecide && <button className={btnGhost} disabled={action.isPending} onClick={() => setAsk({ name: "decide", id: draft._id, title: `Send ${label} back?`, confirmLabel: "Send back", danger: true, reasonLabel: "Reason", reasonRequired: true })}>Send back</button>}
      {canDecide && <button className={btnPrimary} disabled={action.isPending} onClick={() => run(draft._id, "decide", { approve: true })}>Approve</button>}
      <ConfirmModal isOpen={Boolean(ask)} onClose={() => setAsk(null)} busy={action.isPending} {...ask} onConfirm={(note) => run(ask.id, ask.name, ask.name === "decide" ? { approve: false, note } : { note })} />
    </>
  );
};

/** Every version and who changed it. Also the settings' own history. */
export const History = ({ isOpen, onClose, setup }) => {
  const [search, setSearch] = useState("");
  const people = Object.fromEntries(setup.options.employees.map((e) => [e._id, e.name]));
  const rows = [
    ...[["metrics", "KPI"], ["templates", "Template"], ["allocations", "Allocation"]].flatMap(([kind, label]) =>
      setup[kind].flatMap((d) => (d.log || []).map((l) => ({ ...l, what: `${label}: ${d.name || people[d.employee] || "former employee"}`, detail: `version ${d.version}, from ${monthText(d.effectiveFrom)}` })))),
    ...(setup.settings.log || []).map((l) => ({ ...l, what: "Settings", detail: "" })),
  ].filter((r) => `${r.what} ${r.name} ${r.action}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => new Date(b.at) - new Date(a.at));
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Version history" subtitle="An approved version never changes. A change makes the next version.">
      <input className={inputCls} placeholder="Search a KPI, template or person" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search history" />
      <ul className="mt-3 divide-y divide-slate-100">
        {rows.slice(0, 200).map((r, i) => (
          <li key={i} className="py-2.5 text-xs">
            <p className="font-semibold text-slate-800">{r.what}</p>
            <p className="text-slate-600">{[r.action, r.detail].filter(Boolean).join(" · ")}</p>
            {r.note && <p className="text-slate-600 break-words">{r.note}</p>}
            <p className="text-slate-500">{r.name}, {dateText(r.at)}</p>
          </li>
        ))}
        {!rows.length && <li className="py-8 text-center text-sm text-slate-500">Nothing here</li>}
      </ul>
      {rows.length > 200 && <p className="text-xs text-slate-500 mt-2">Showing the last 200 changes. Search to find older ones.</p>}
    </Drawer>
  );
};

export const startMonth = (item) => (item && item.status !== "approved" ? item.effectiveFrom : thisMonth());
