import React, { useState } from "react";
import { Card, ConfirmModal, ErrorState, Field, Spinner, btnGhost, btnPrimary, inputCls } from "../accounts/components/ui";
import { Note } from "../kpi/components";
import { dateText, monthText, thisMonth } from "../kpi/utils";
import { useIncentiveSetup, useSaveSettings, useSetMode } from "./api";

const Form = ({ setup }) => {
  const { settings, access, lastApproved } = setup;
  const [form, setForm] = useState(() => ({ startMonth: thisMonth(), staffView: false, appealDays: 3, pool: { percent: 10, cap: 10000 }, ...settings }));
  const [liveFrom, setLiveFrom] = useState(thisMonth());
  const [mode, setMode] = useState(null);
  const save = useSaveSettings();
  const change = useSetMode();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const pool = (patch) => set({ pool: { ...form.pool, ...patch } });
  const { startMonth, staffView, appealDays } = form;
  return (
    <fieldset disabled={!access.approve} className="space-y-4 max-w-3xl">
      {!access.approve && <Note>Only an admin can change these.</Note>}
      {!settings && <Note>Starting opens this page to the accountant and HR in preview mode. Nothing is paid until an admin goes live.</Note>}
      <Card title="How it works">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="First month" hint={lastApproved ? "Can't change after a month is approved" : "Payments before it never earn"}><input type="month" className={inputCls} max={thisMonth()} disabled={Boolean(lastApproved)} value={startMonth} onChange={(e) => e.target.value && set({ startMonth: e.target.value })} /></Field>
          <Field label="Days staff can ask about their figures" hint="Working days after the accountant's check"><input type="number" min="1" max="30" className={inputCls} value={appealDays} onChange={(e) => set({ appealDays: e.target.value })} /></Field>
          <Field label="Team pool: share of operating profit (%)"><input type="number" min="0" max="100" step="any" className={inputCls} value={form.pool.percent} onChange={(e) => pool({ percent: e.target.value })} /></Field>
          <Field label="Team pool: most in a month (₹)"><input type="number" min="0" className={inputCls} value={form.pool.cap} onChange={(e) => pool({ cap: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 mt-4"><input type="checkbox" checked={staffView} onChange={(e) => set({ staffView: e.target.checked })} /> Staff see their own figures during the preview</label>
        {access.approve && <div className="flex justify-end mt-4"><button className={btnPrimary} disabled={save.isPending} onClick={() => save.mutate({ startMonth, staffView, appealDays, pool: form.pool })}>{settings ? "Save" : "Start in preview mode"}</button></div>}
      </Card>
      {settings && (
        <Card title="Preview or live" subtitle={settings.mode === "live" ? `Live from ${monthText(settings.liveFrom)}. Approved amounts go to payroll.` : "Preview. Approved months are for checking only."}>
          {access.approve && (settings.mode === "live" ? <button className={btnGhost} onClick={() => setMode("preview")}>Back to preview</button> : (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Live from" hint="Earlier months stay a preview for good"><input type="month" min={thisMonth()} className={inputCls} value={liveFrom} onChange={(e) => e.target.value && setLiveFrom(e.target.value)} /></Field>
              <button className={btnGhost} onClick={() => setMode("live")}>Go live</button>
            </div>
          ))}
        </Card>
      )}
      {settings?.log?.length > 0 && <Card title="History"><ul className="text-xs text-slate-600 space-y-1.5">{[...settings.log].reverse().slice(0, 30).map((l, i) => <li key={i}>{dateText(l.at)}, {l.name}: {l.action}{l.note ? ` (${l.note})` : ""}</li>)}</ul></Card>}
      <ConfirmModal isOpen={Boolean(mode)} onClose={() => setMode(null)} busy={change.isPending} title={mode === "live" ? `Go live from ${monthText(liveFrom)}?` : "Go back to preview?"} message={mode === "live" ? "Approved incentives from that month are added to payroll." : "Months approved from now on are not paid. Those already approved stay."} reasonLabel="Who approved this?" reasonRequired confirmLabel={mode === "live" ? "Go live" : "Back to preview"} onConfirm={(note) => change.mutate({ mode, liveFrom, note }, { onSuccess: () => setMode(null) })} />
    </fieldset>
  );
};

const Settings = () => {
  const { data, isLoading, isError, error, refetch } = useIncentiveSetup();
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  return <Form key={data.settings?.updatedAt || "new"} setup={data} />;
};

export default Settings;
