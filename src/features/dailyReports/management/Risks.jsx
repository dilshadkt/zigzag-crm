import React, { useState } from "react";
import { FiPlus, FiShield, FiUsers, FiX } from "react-icons/fi";
import { Card, Drawer, EmptyState, ErrorState, Field, Spinner, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { newKey } from "../otherWork/utils";
import { dayText, idOf, stamp } from "../utils";
import { PersonSelect } from "./ActionForm";
import { useOptions, useRisks, useSaveRisk } from "./api";

const SCALE = { severity: ["", "1 Very small", "2 Small", "3 Medium", "4 Big", "5 Very big"], likelihood: ["", "1 Very unlikely", "2 Unlikely", "3 Possible", "4 Likely", "5 Almost sure"] };
const Scale = ({ name, value, onChange }) => <select className={inputCls} value={value} onChange={onChange}><option value="">Choose</option>{SCALE[name].slice(1).map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select>;

const RiskForm = ({ item, onClose }) => {
  const isBackup = item.kind === "backup";
  const { data: options } = useOptions();
  const save = useSaveRisk();
  const [key] = useState(newKey);
  const [form, setForm] = useState({
    title: item.title || "", detail: item.detail || "", severity: item.severity || "", likelihood: item.likelihood || "", owner: idOf(item.owner), mitigation: item.mitigation || "", dueDay: item.dueDay || "", residual: item.residual || "",
    person: idOf(item.person), backups: (item.backups || []).map((b) => ({ user: idOf(b.user), ready: b.ready })), status: item.status || "open", note: "",
  });
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e?.target ? e.target.value : e }));
  const setBackup = (index, patch) => setForm((f) => ({ ...f, backups: f.backups.map((b, i) => (i === index ? { ...b, ...patch } : b)) }));
  const problem = !form.title.trim() ? (isBackup ? "Write the role" : "Describe the risk") : !isBackup && !(form.severity && form.likelihood) ? "Choose how bad and how likely it is" : !isBackup && !form.owner ? "Choose who watches it" : form.status === "closed" && item.status === "open" && !form.note.trim() ? "Say why it is closed" : "";
  const submit = () => save.mutateAsync({ ...form, id: item._id, revision: item.revision, kind: item.kind, clientKey: key, severity: Number(form.severity), likelihood: Number(form.likelihood), backups: form.backups.filter((b) => b.user) }).then(onClose).catch(() => {});
  return (
    <Drawer isOpen onClose={onClose} title={isBackup ? "Backup for a role" : "Risk"} subtitle="Only management sees this" footer={<>{problem && <p className="mr-auto text-xs text-amber-700">{problem}</p>}<button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={save.isPending || Boolean(problem)} onClick={submit}>Save</button></>}>
      <div className="space-y-4">
        <Field label={isBackup ? "Role or work" : "What could go wrong"} required><input className={inputCls} maxLength={300} value={form.title} onChange={set("title")} /></Field>
        {isBackup ? (
          <>
            <Field label="Who does it now"><PersonSelect label="Who does it now" people={options?.people} value={form.person} onChange={set("person")} /></Field>
            <Field label="Who can take over" group>
              <div className="space-y-2">
                {form.backups.map((b, i) => (
                  <div key={i} className="flex gap-2">
                    <PersonSelect label="Backup" people={options?.people} value={b.user} onChange={(user) => setBackup(i, { user })} />
                    <select className={`${inputCls} !w-36`} aria-label="How ready" value={b.ready} onChange={(e) => setBackup(i, { ready: e.target.value })}><option value="ready">Ready</option><option value="training">In training</option></select>
                    <button type="button" className={btnSmall} aria-label="Remove" onClick={() => setForm((f) => ({ ...f, backups: f.backups.filter((_, j) => j !== i) }))}><FiX /></button>
                  </div>
                ))}
                <button type="button" className={btnSmall} onClick={() => setForm((f) => ({ ...f, backups: [...f.backups, { user: "", ready: "training" }] }))}><FiPlus /> Add a person</button>
              </div>
            </Field>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="How bad would it be" required><Scale name="severity" value={form.severity} onChange={set("severity")} /></Field>
              <Field label="How likely is it" required><Scale name="likelihood" value={form.likelihood} onChange={set("likelihood")} /></Field>
              <Field label="Who watches it" required><PersonSelect label="Who watches it" people={options?.people} value={form.owner} onChange={set("owner")} /></Field>
              <Field label="By"><input type="date" className={inputCls} value={form.dueDay} onChange={set("dueDay")} /></Field>
            </div>
            <Field label="What we do about it"><textarea className={inputCls} rows={2} maxLength={3000} value={form.mitigation} onChange={set("mitigation")} /></Field>
            <Field label="Risk left after that"><select className={inputCls} value={form.residual} onChange={set("residual")}><option value="">Not judged yet</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></Field>
          </>
        )}
        <Field label="Details"><textarea className={inputCls} rows={2} maxLength={3000} value={form.detail} onChange={set("detail")} /></Field>
        {item._id && (
          <>
            <Field label="State"><select className={inputCls} value={form.status} onChange={set("status")}><option value="open">Open</option><option value="closed">Closed</option></select></Field>
            <Field label="Note about this change" required={form.status === "closed" && item.status === "open"}><input className={inputCls} maxLength={2000} value={form.note} onChange={set("note")} /></Field>
            <ul className="space-y-1 text-xs text-slate-500">{item.log.map((l, i) => <li key={i}>{`${{ added: "Added", reviewed: "Checked", closed: "Closed" }[l.action]} by ${l.name}, ${stamp(l.at)}${l.note ? `: ${l.note}` : ""}`}</li>)}</ul>
          </>
        )}
      </div>
    </Drawer>
  );
};

/** Risk register and backup plan. Management only. */
const Risks = () => {
  const { data, isLoading, isError, error, refetch } = useRisks();
  const [item, setItem] = useState(null);
  const [closed, setClosed] = useState(false);
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const of = (kind) => data.rows.filter((r) => r.kind === kind && (closed || r.status === "open"));
  const risks = of("risk").sort((a, b) => b.score - a.score);
  const backups = of("backup");
  const row = "w-full flex items-start justify-between gap-3 py-2.5 text-left hover:bg-slate-50";
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} /> Show closed ones</label>
      <Card title="Risks" subtitle="Score = how bad × how likely" actions={<button className={btnSmall} onClick={() => setItem({ kind: "risk" })}><FiPlus /> Add a risk</button>}>
        {risks.length === 0 && <EmptyState icon={FiShield} title="No risks written down" />}
        <ul className="divide-y divide-slate-100">
          {risks.map((r) => (
            <li key={r._id}><button type="button" className={row} onClick={() => setItem(r)}>
              <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800 break-words">{r.title}</span><span className="block text-xs text-slate-500 break-words">{[r.ownerName, r.mitigation, r.dueDay && `by ${dayText(r.dueDay)}`, r.residual && `${r.residual} after that`, r.status === "closed" && "closed"].filter(Boolean).join(" · ")}</span></span>
              <span className={`rounded-lg px-2 py-1 text-xs font-bold ${r.score >= data.highFrom ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-700"}`}>{r.score}{r.score >= data.highFrom ? " High" : ""}</span>
            </button></li>
          ))}
        </ul>
      </Card>
      <Card title="Backup for key people" subtitle="Who can take over a role" actions={<button className={btnSmall} onClick={() => setItem({ kind: "backup" })}><FiPlus /> Add a role</button>}>
        {backups.length === 0 && <EmptyState icon={FiUsers} title="No roles written down" />}
        <ul className="divide-y divide-slate-100">
          {backups.map((r) => {
            const ready = r.backups.some((b) => b.ready === "ready");
            return (
              <li key={r._id}><button type="button" className={row} onClick={() => setItem(r)}>
                <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800 break-words">{r.title}{r.personName ? `: ${r.personName}` : ""}</span><span className="block text-xs text-slate-500 break-words">{r.backups.map((b) => `${b.name} (${b.ready === "ready" ? "ready" : "in training"})`).join(", ") || "Nobody can take over yet"}</span></span>
                <span className={`rounded-lg px-2 py-1 text-xs font-bold whitespace-nowrap ${ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{ready ? "Covered" : "Not covered"}</span>
              </button></li>
            );
          })}
        </ul>
      </Card>
      {item && <RiskForm item={item} onClose={() => setItem(null)} />}
    </div>
  );
};

export default Risks;
