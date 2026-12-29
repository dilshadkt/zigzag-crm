import React, { useEffect, useState } from "react";
import { Drawer, ErrorState, Field, Spinner, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { dayText } from "../utils";
import Figures from "./Figures";
import { useSaveDraft, useSendManagement, useWriting } from "./api";
import { periodText } from "./utils";

const Answer = ({ field, value, onChange }) => {
  const props = { className: inputCls, value, onChange: (e) => onChange(e.target.value) };
  if (field.type === "yesno") return <select {...props}><option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></select>;
  if (field.type === "choice") return <select {...props}><option value="">Choose</option>{field.options.map((o) => <option key={o}>{o}</option>)}</select>;
  if (field.type === "number") return <input type="number" step="any" {...props} />;
  if (field.type === "link") return <input placeholder="https://" maxLength={1000} {...props} />;
  return <textarea rows={2} maxLength={5000} {...props} />;
};

/** `target`: { template, from, subject }, null when closed. */
const WriteReport = ({ target, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useWriting(target);
  const draft = useSaveDraft();
  const send = useSendManagement();
  const [answers, setAnswers] = useState({});
  const [evidence, setEvidence] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const ready = data ? `${data.template._id}:${data.from}:${data.subject}` : "";
  useEffect(() => {
    if (!ready) return;
    setAnswers(data.answers);
    setEvidence(data.evidence.join("\n"));
    setChangeNote("");
    // Only another report replaces what was typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  const template = data?.template;
  const missing = template?.fields.find((f) => f.required && !String(answers[f.key] || "").trim());
  const links = evidence.split(/\s+/).filter(Boolean);
  const asked = data?.report?.status === "clarification";
  const problem = missing ? `Fill in "${missing.label}"` : template?.evidenceRequired && !links.length ? "Add a link as proof" : data?.report && !changeNote.trim() ? (asked ? "Answer the question" : "Say what you corrected") : "";
  const body = () => ({ template: template._id, from: data.from, subject: data.subject, answers, evidence: links });
  return (
    <Drawer
      isOpen={Boolean(target)}
      onClose={onClose}
      title={template ? template.name : "Report"}
      subtitle={data ? [data.subjectName, periodText(template.frequency, data.from, data.to), `due ${dayText(data.dueDay)}`].join(" · ") : ""}
      width="max-w-3xl"
      footer={
        data ? (
          <>
            {problem && <p className="mr-auto text-xs text-amber-700">{problem}</p>}
            {!data.report && <button className={btnGhost} disabled={draft.isPending} onClick={() => draft.mutateAsync(body()).then(onClose).catch(() => {})}>Save for later</button>}
            <button className={btnPrimary} disabled={send.isPending || Boolean(problem)} onClick={() => send.mutateAsync({ ...body(), revision: data.report?.revision, changeNote }).then(onClose).catch(() => {})}>{send.isPending ? "Sending…" : data.report ? "Send correction" : "Send report"}</button>
          </>
        ) : null
      }
    >
      {isLoading ? (
        <Spinner label="Reading the figures" />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data ? (
        <div className="space-y-5">
          {template.purpose && <p className="text-sm text-slate-600">{template.purpose}</p>}
          {data.to >= data.today && template.frequency !== "daily" && <p className="rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-800">This period is still running. The figures are up to today.</p>}
          {asked && <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-800"><b>Question:</b> {data.report.question}</p>}
          {data.report && <Field label={asked ? "Your answer" : "What are you correcting?"} required hint="The report sent before is kept as well"><input className={inputCls} maxLength={1000} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} /></Field>}
          <Figures figures={data.figures} />
          {template.fields.map((f) => <Field key={f.key} label={f.label} required={f.required}><Answer field={f} value={answers[f.key] || ""} onChange={(v) => setAnswers((a) => ({ ...a, [f.key]: v }))} /></Field>)}
          <Field label="Links as proof" required={template.evidenceRequired} hint="One on each line"><textarea className={inputCls} rows={2} value={evidence} onChange={(e) => setEvidence(e.target.value)} /></Field>
        </div>
      ) : null}
    </Drawer>
  );
};

export default WriteReport;
