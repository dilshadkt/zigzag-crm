import React, { useState } from "react";
import { Field, btnPrimary, btnSmall, inputCls } from "../accounts/components/ui";
import { usePeople } from "../taskRequests/api";
import { useDecide } from "./api";
import { DECISIONS, idOf } from "./utils";

const NEEDS_DATE = ["reschedule", "reassign", "action"];
const NEEDS_PERSON = ["reassign", "action"];

/** What a reviewer does about one unfinished task. */
const DecideForm = ({ report, row, today, isManagement }) => {
  const [form, setForm] = useState({ type: "", note: "", owner: "", dueDay: "", link: "", task: "" });
  const { data: people } = usePeople(NEEDS_PERSON.includes(form.type));
  const decide = useDecide();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const chosen = DECISIONS.find((d) => d.type === form.type);
  // A task that is finished or gone can't get a new date or person
  const taskOpen = row.now && !row.now.removed && !["on-review", "approved", "client-approved", "completed"].includes(row.now.status);
  const choices = DECISIONS.filter((d) => !(d.type === "escalate" && isManagement) && (taskOpen || !["reschedule", "reassign"].includes(d.type)));
  const ready = form.note.trim() && (!NEEDS_DATE.includes(form.type) || form.dueDay) && (!NEEDS_PERSON.includes(form.type) || form.owner);
  // The id at the end of a pasted task link
  const taskId = form.task.match(/[a-f\d]{24}(?![\s\S]*[a-f\d]{24})/i)?.[0];

  return (
    <div className="border-t border-slate-100 pt-3" data-testid="decide">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="What to do">
        {choices.map((d) => (
          <button key={d.type} type="button" aria-pressed={form.type === d.type} className={`${btnSmall} ${form.type === d.type ? "!border-[#3F8CFF] !text-[#3F8CFF] !bg-blue-50" : ""}`} onClick={() => set({ type: d.type })}>
            {d.label}
          </button>
        ))}
      </div>
      {chosen && (
        <div className="mt-3 space-y-3">
          <Field label={chosen.note} required><textarea className={inputCls} rows={2} maxLength={2000} value={form.note} onChange={(e) => set({ note: e.target.value })} /></Field>
          {NEEDS_DATE.includes(form.type) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {NEEDS_PERSON.includes(form.type) && (
                <Field label="Who" required>
                  <select className={inputCls} value={form.owner} onChange={(e) => set({ owner: e.target.value })}>
                    <option value="">Choose</option>
                    {people?.filter((p) => form.type === "action" || p._id !== idOf(report.employee)).map((p) => <option key={p._id} value={p._id}>{[p.name, p.position && `(${p.position})`].filter(Boolean).join(" ")}</option>)}
                  </select>
                </Field>
              )}
              <Field label={form.type === "action" ? "By" : "New due date"} required><input type="date" min={today} className={inputCls} value={form.dueDay} onChange={(e) => set({ dueDay: e.target.value })} /></Field>
            </div>
          )}
          {form.type === "action" && (
            <Field label="Link of a task for this, if there is one" error={form.task.trim() && !taskId ? "This is not a task link" : ""}><input className={inputCls} value={form.task} onChange={(e) => set({ task: e.target.value })} /></Field>
          )}
          {form.type === "resolve" && (
            <Field label="Link that shows it"><input className={inputCls} maxLength={1000} value={form.link} onChange={(e) => set({ link: e.target.value })} /></Field>
          )}
          <button
            type="button"
            className={btnPrimary}
            disabled={!ready || decide.isPending || Boolean(form.task.trim() && !taskId)}
            onClick={() =>
              decide
                .mutateAsync({ id: report._id, row: row._id, revision: report.revision, type: form.type, note: form.note, owner: form.owner || undefined, dueDay: form.dueDay || undefined, link: form.link, task: form.type === "action" ? taskId : undefined })
                .catch(() => {})
            }
          >
            {decide.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      )}
    </div>
  );
};

export default DecideForm;
