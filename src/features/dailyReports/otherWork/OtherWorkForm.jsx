import React, { useEffect, useState } from "react";
import { Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import SimilarWork from "../../taskRequests/SimilarWork";
import { useRequestOptions } from "../../taskRequests/api";
import { useSettled } from "../../taskRequests/utils";
import { addDays, dayText, idOf, minutesText } from "../utils";
import { useSaveOther, useSimilar } from "./api";
import { newKey } from "./utils";

const OTHER = "other";
const blank = (day) => ({ day, title: "", description: "", project: "", taskCategory: "", suggestedCategory: "", hours: "", quantity: "", link: "", mode: "new", targetTask: "", targetTitle: "", reason: "", collected: false, reference: "", answer: "" });
const fromWork = (w) => ({
  ...blank(w.day), title: w.title, description: w.description, project: idOf(w.project), taskCategory: idOf(w.taskCategory) || OTHER, suggestedCategory: w.suggestedCategory, hours: String(Math.round((w.minutes / 60) * 100) / 100),
  quantity: w.quantity ?? "", link: w.link, mode: w.mode, targetTask: idOf(w.targetTask), targetTitle: w.targetTitle, reason: w.reason, collected: Boolean(w.cash?.collected), reference: w.cash?.reference || "",
});

/** Adds work that is not in the CRM yet, or changes it. `day` set: open. `work`: the entry being changed. */
const OtherWorkForm = ({ day, work = null, onClose }) => {
  const isOpen = Boolean(day);
  const { data: options } = useRequestOptions(isOpen);
  const save = useSaveOther();
  const [form, setForm] = useState(blank(""));
  const [key, setKey] = useState("");
  const [refused, setRefused] = useState("");
  useEffect(() => {
    if (!isOpen) return;
    setForm(work ? fromWork(work) : blank(day));
    setKey(newKey());
    setRefused("");
    // Filled in when it opens; a refresh behind it must not replace what is typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, work?._id, day]);
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setRefused("");
  };

  const isOther = form.taskCategory === OTHER;
  const category = isOther ? "" : form.taskCategory;
  const asked = useSettled(isOpen && form.title.trim().length >= 4 ? { id: work?._id, title: form.title.trim(), day: form.day, project: form.project || undefined, taskCategory: category || undefined } : null);
  const { data: similar } = useSimilar(asked);
  const matches = similar?.matches || [];
  const ownBefore = (similar?.logs || []).filter((l) => l.level !== "possible");
  const strong = matches.some((m) => m.level !== "possible") || ownBefore.length > 0;
  const needsReason = form.mode === "contribution" || (form.mode === "new" && strong);
  const minutes = Math.round(Number(form.hours) * 60);
  const problem =
    form.title.trim().length < 3 ? "Say what you did"
    : !form.taskCategory && form.mode !== "link" ? "Choose a category"
    : isOther && !form.suggestedCategory.trim() && form.mode !== "link" ? "Write what kind of work it was"
    : !(minutes >= 1) ? "Enter how long it took"
    : form.collected && !form.reference.trim() ? "Enter the receipt or invoice number"
    : needsReason && !form.reason.trim() ? (form.mode === "contribution" ? "Say what you did extra" : "Say why this is new")
    : work?.status === "clarify" && !form.answer.trim() ? "Answer the question"
    : "";

  const submit = () =>
    save
      .mutateAsync({
        id: work?._id,
        data: {
          clientKey: key, revision: work?.revision, day: form.day, title: form.title, description: form.description, project: form.project || null, taskCategory: category || null, suggestedCategory: form.suggestedCategory,
          minutes, quantity: form.quantity, link: form.link, mode: form.mode, targetTask: form.targetTask || null, reason: form.reason, cash: { collected: form.collected, reference: form.reference }, answer: form.answer,
          seenMatches: [...matches, ...ownBefore].map((m) => m._id),
        },
      })
      .then(onClose)
      .catch((error) => setRefused(["SIMILAR_WORK"].includes(error?.code) ? error.message : ""));

  const today = options?.today;
  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={work ? "Change other work" : "Add other work"}
      subtitle="Work you did that is not in your tasks"
      footer={
        <>
          {(refused || problem) && <p className="mr-auto text-xs text-amber-700">{refused || problem}</p>}
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={save.isPending || Boolean(problem)} onClick={submit}>{save.isPending ? "Saving…" : form.mode === "link" ? "Link to the task" : "Send for approval"}</button>
        </>
      }
    >
      <div className="space-y-4">
        {work?.status === "clarify" && (
          <div className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-800 space-y-2">
            <p><span className="font-semibold">{work.reviewerName} asks:</span> {work.reviewNote}</p>
            <Field label="Your answer" required><textarea className={inputCls} rows={2} maxLength={1000} value={form.answer} onChange={(e) => set({ answer: e.target.value })} /></Field>
          </div>
        )}
        <Field label="What you did" required><input className={inputCls} maxLength={300} placeholder="For example: set up the room for the SEO class" value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client">
            <select className={inputCls} value={form.project} disabled={form.mode !== "new"} onChange={(e) => set({ project: e.target.value })}>
              <option value="">Internal (no client)</option>
              {options?.projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Category" required={form.mode !== "link"}>
            <select className={inputCls} value={form.taskCategory} onChange={(e) => set({ taskCategory: e.target.value })}>
              <option value="">Choose</option>
              {options?.categories.filter((c) => !c.coversWork).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              <option value={OTHER}>Other (none of these)</option>
            </select>
          </Field>
        </div>
        {isOther && <Field label="What kind of work was it?" required hint="Your head puts it in the right category"><input className={inputCls} maxLength={120} value={form.suggestedCategory} onChange={(e) => set({ suggestedCategory: e.target.value })} /></Field>}

        {form.mode !== "new" ? (
          <div className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 flex items-start justify-between gap-3">
            <span>{form.mode === "link" ? "This is the same work as " : "An extra part of "}<b>{form.targetTitle}</b>{form.mode === "link" && <span className="block text-xs text-slate-500 mt-0.5">That task gives its own points, so nothing is added.</span>}</span>
            <button type="button" className={btnSmall} onClick={() => set({ mode: "new", targetTask: "", targetTitle: "" })}>Undo</button>
          </div>
        ) : (
          <SimilarWork
            matches={matches}
            title={strong && matches.length ? "This may already be a task" : undefined}
            text="Same work: link it. You did something extra on it: add your part. Otherwise write below why it is new."
            compact
            actions={[
              { label: "Link to this", onClick: (m) => set({ mode: "link", targetTask: m._id, targetTitle: m.title, project: m.projectId || "" }) },
              { label: "Add my extra part", onClick: (m) => set({ mode: "contribution", targetTask: m._id, targetTitle: m.title, project: m.projectId || "" }) },
            ]}
          />
        )}
        {ownBefore.length > 0 && form.mode !== "link" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-slate-700">
            <p className="font-bold text-amber-800">Added already</p>
            {ownBefore.map((l) => <p key={l._id} className="mt-1">{`${l.own ? "You" : l.employeeName}, ${dayText(l.day)}: ${l.title}, ${minutesText(l.minutes)}`}</p>)}
          </div>
        )}
        {needsReason && <Field label={form.mode === "contribution" ? "What did you do extra?" : "Why is this new work?"} required><input className={inputCls} maxLength={500} value={form.reason} onChange={(e) => set({ reason: e.target.value })} /></Field>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Day" required><input type="date" className={inputCls} value={form.day} max={today} min={today ? addDays(today, -7) : undefined} onChange={(e) => e.target.value && set({ day: e.target.value })} /></Field>
          <Field label="Hours" required><input type="number" min="0" max="24" step="any" className={inputCls} value={form.hours} onChange={(e) => set({ hours: e.target.value })} /></Field>
          <Field label="Quantity" hint="If it can be counted"><input type="number" min="0" step="any" className={inputCls} value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
        </div>
        <Field label="Details"><textarea className={inputCls} rows={2} maxLength={3000} value={form.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <Field label="Link to a photo or file" hint="If you have one"><input className={inputCls} maxLength={1000} placeholder="https://" value={form.link} onChange={(e) => set({ link: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.collected} onChange={(e) => set({ collected: e.target.checked })} /> I collected money on this visit</label>
        {form.collected && <Field label="Receipt or invoice number" required hint="Accounts checks it. The money itself is entered in Accounts, not here."><input className={inputCls} maxLength={200} value={form.reference} onChange={(e) => set({ reference: e.target.value })} /></Field>}
      </div>
    </Drawer>
  );
};

export default OtherWorkForm;
