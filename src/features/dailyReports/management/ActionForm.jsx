import React, { useEffect, useState } from "react";
import { Drawer, Field, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { dayText } from "../utils";
import { newKey } from "../otherWork/utils";
import { useAddAction, useOptions } from "./api";
import { KIND } from "./utils";

export const PersonSelect = ({ value, onChange, people, label }) => (
  <select className={inputCls} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">Choose</option>
    {people?.map((p) => <option key={p._id} value={p._id}>{p.name}{p.position ? ` (${p.position})` : ""}</option>)}
  </select>
);

/** A decision or something to do. `source` { type, id, label }: where it was decided. */
const ActionForm = ({ isOpen, source, onClose }) => {
  const { data: options } = useOptions(isOpen);
  const add = useAddAction();
  const [form, setForm] = useState({});
  useEffect(() => {
    if (isOpen) setForm({ clientKey: newKey(), kind: "action", title: "", detail: "", owner: "", dueDay: "", linkedTask: "", meeting: "", problem: "" });
  }, [isOpen]);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));
  const problem = !form.title?.trim() ? "Write what has to be done" : !form.owner ? "Choose who is responsible" : !form.dueDay ? "Choose a date" : form.kind === "capa" && !form.problem.trim() ? "Describe the problem" : "";
  const submit = () =>
    add
      .mutateAsync({
        ...form,
        source: source ? { type: source.type, id: source.id } : form.meeting ? { type: "meeting", id: form.meeting } : undefined,
        decidedDay: !source && form.meeting ? options.meetings.find((m) => m._id === form.meeting)?.day : undefined,
        capa: form.kind === "capa" ? { problem: form.problem } : undefined,
      })
      .then(onClose)
      .catch(() => {});
  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Record a decision"
      subtitle={source?.label || "Write it once. Everybody who has to act on it sees it."}
      footer={<>{problem && <p className="mr-auto text-xs text-amber-700">{problem}</p>}<button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={add.isPending || Boolean(problem)} onClick={submit}>Save</button></>}
    >
      <div className="space-y-4">
        <Field label="What is it?"><select className={inputCls} value={form.kind || "action"} onChange={set("kind")}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="What was decided, or has to be done" required><textarea className={inputCls} rows={2} maxLength={500} value={form.title || ""} onChange={set("title")} /></Field>
        {form.kind === "capa" && <Field label="The problem" required hint="The cause and the prevention are filled in when it is finished"><textarea className={inputCls} rows={2} maxLength={2000} value={form.problem || ""} onChange={set("problem")} /></Field>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Responsible" required><PersonSelect label="Responsible" people={options?.people} value={form.owner || ""} onChange={set("owner")} /></Field>
          <Field label="By" required><input type="date" className={inputCls} min={options?.today} value={form.dueDay || ""} onChange={set("dueDay")} /></Field>
        </div>
        {!source && (
          <Field label="Decided in a meeting?">
            <select className={inputCls} value={form.meeting || ""} onChange={set("meeting")}><option value="">No</option>{options?.meetings.map((m) => <option key={m._id} value={m._id}>{m.title} ({dayText(m.day)})</option>)}</select>
          </Field>
        )}
        <Field label="Link of the task" hint="If there is a task for it already"><input className={inputCls} placeholder="Paste the link of the task" value={form.linkedTask || ""} onChange={set("linkedTask")} /></Field>
        <Field label="Details"><textarea className={inputCls} rows={2} maxLength={3000} value={form.detail || ""} onChange={set("detail")} /></Field>
      </div>
    </Drawer>
  );
};

export default ActionForm;
