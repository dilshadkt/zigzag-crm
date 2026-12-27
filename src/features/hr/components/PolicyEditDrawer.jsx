import React, { useEffect, useRef, useState } from "react";
import { FiPaperclip, FiTrash2, FiUpload } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useCreatePolicy, useRemovePolicyFile, useUpdatePolicy, useUploadPolicyFile } from "../hooks/useHr";
import { KIND_GROUPS, PERSONAL_KINDS, dayKey, fmtSize } from "../utils";
import PeoplePicker from "./PeoplePicker";

const audienceMode = (a) =>
  a?.mode || ((a?.people || a?.users || []).length ? "people" : (a?.positions || []).length ? "positions" : a?.all === false ? "departments" : "all");
const REMIND_OPTIONS = [
  { value: 0, label: "Off" },
  { value: 1, label: "Every day" },
  { value: 2, label: "Every 2 days" },
  { value: 3, label: "Every 3 days" },
  { value: 7, label: "Every week" },
];
const NEW_TITLES = { warning: "New warning letter", appreciation: "New appreciation letter", letter: "New letter" };

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx";
const MAX_MB = 20;

/**
 * Add or edit an HR document (policy, SOP, handbook, circular, notice, report,
 * or a letter to chosen people): title, who it goes to, whether it must be
 * acknowledged, the text and/or a file, a due date and automatic reminders. New
 * documents are saved as drafts; Publish (in the document drawer) sends them.
 * `defaults` presets a new one (e.g. { kind: "warning" }).
 */
const PolicyEditDrawer = ({ isOpen, onClose, policy, onSaved, defaults }) => {
  const { meta } = useHr();
  const departments = meta?.departments || [];
  const positions = meta?.positions || [];
  const create = useCreatePolicy();
  const update = useUpdatePolicy();
  const uploadFile = useUploadPolicyFile();
  const removeFile = useRemovePolicyFile();
  const fileInput = useRef(null);
  const [form, setForm] = useState(null);
  const [newFile, setNewFile] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const kind = policy?.kind || defaults?.kind || "policy";
    setForm({
      title: policy?.title || "",
      kind,
      body: policy?.body || "",
      dueDate: policy?.dueDate ? dayKey(policy.dueDate) : "",
      mode: policy ? audienceMode(policy.audience) : PERSONAL_KINDS.includes(kind) ? "people" : "all",
      departments: (policy?.audience?.departments || []).map((d) => String(d._id || d)),
      users: (policy?.audience?.people || []).map((u) => String(u._id || u)),
      positions: policy?.audience?.positions || [],
      requiresAck: policy ? policy.requiresAck !== false : true,
      confidential: Boolean(policy?.confidential && !PERSONAL_KINDS.includes(kind) && audienceMode(policy.audience) !== "people"),
      autoRemindDays: policy?.autoRemindDays || 0,
      askAgain: false,
    });
    setNewFile(null);
  }, [isOpen, policy, defaults]);

  if (!form) return null;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isPublished = policy?.status === "published";
  const busy = create.isPending || update.isPending || uploadFile.isPending;
  const hasFile = Boolean(newFile || policy?.file);
  const personal = PERSONAL_KINDS.includes(form.kind);
  const audienceOk =
    form.mode === "all"
      ? !personal
      : form.mode === "departments"
        ? !personal && form.departments.length
        : form.mode === "positions"
          ? !personal && form.positions.length
          : form.users.length;
  const valid = form.title.trim() && audienceOk && (!isPublished || form.body.trim() || hasFile);
  const setKind = (kind) => set(PERSONAL_KINDS.includes(kind) ? { kind, mode: "people" } : { kind });

  const toggle = (key, id) => set({ [key]: form[key].includes(id) ? form[key].filter((d) => d !== id) : [...form[key], id] });
  // Chosen people: always private to them
  const privateToThem = form.mode === "people";

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`The file is larger than ${MAX_MB} MB`);
    setNewFile(f);
    // A new file on a published document usually means new wording
    if (isPublished) set({ askAgain: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      title: form.title,
      kind: form.kind,
      body: form.body,
      dueDate: form.dueDate || null,
      audience: {
        all: form.mode === "all",
        departments: form.mode === "departments" ? form.departments : [],
        positions: form.mode === "positions" ? form.positions : [],
        users: form.mode === "people" ? form.users : [],
      },
      requiresAck: form.requiresAck,
      confidential: privateToThem || form.confidential,
      autoRemindDays: form.requiresAck ? Number(form.autoRemindDays) : 0,
    };
    let created = null;
    try {
      let saved;
      if (policy) {
        const askAgain = isPublished && form.askAgain;
        if (askAgain) {
          // Save the new version first: that keeps the old wording and file in
          // the history, then the new file goes on the new version
          saved = (await update.mutateAsync({ id: policy._id, ...body, askAgain })).document;
          if (newFile) saved = (await uploadFile.mutateAsync({ id: policy._id, file: newFile })).document;
        } else {
          if (newFile) await uploadFile.mutateAsync({ id: policy._id, file: newFile });
          saved = (await update.mutateAsync({ id: policy._id, ...body, askAgain: false })).document;
        }
      } else {
        created = (await create.mutateAsync(body)).document;
        saved = newFile ? (await uploadFile.mutateAsync({ id: created._id, file: newFile })).document : created;
        toast.success("Saved as a draft. Publish it to send it to staff");
      }
      onClose();
      onSaved?.(saved);
    } catch {
      // The hooks already showed the error. If only the upload failed, the
      // draft exists: open it so the file can be added there.
      if (created) {
        onClose();
        onSaved?.(created);
      }
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-2xl"
      title={policy ? `Edit: ${policy.title}` : NEW_TITLES[defaults?.kind] || "New document"}
      subtitle={policy ? "" : "Saved as a draft first. Nobody sees it until you publish it."}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="hr-policy-form" className={btnPrimary} disabled={!valid || busy} data-testid="policy-save">
            {busy ? "Saving…" : policy ? "Save" : "Save draft"}
          </button>
        </>
      }
    >
      <form id="hr-policy-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Title" required className="sm:col-span-2">
            <input
              className={inputCls}
              value={form.title}
              maxLength={200}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={form.kind === "warning" ? "e.g. Warning: repeated late coming" : "e.g. Privacy policy"}
              data-testid="policy-title"
            />
          </Field>
          <Field label="Type">
            <select className={selectCls} value={form.kind} onChange={(e) => setKind(e.target.value)} data-testid="policy-kind">
              {KIND_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.kinds.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Send to" group>
          <div className="space-y-2">
            {!personal && (
              <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={form.mode === "all"} onChange={() => set({ mode: "all" })} /> All staff
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={form.mode === "departments"} onChange={() => set({ mode: "departments" })} data-testid="policy-some-depts" /> Some departments
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={form.mode === "positions"} onChange={() => set({ mode: "positions" })} data-testid="policy-some-positions" /> Some positions
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={form.mode === "people"} onChange={() => set({ mode: "people" })} data-testid="policy-some-people" /> Specific people
                </label>
              </div>
            )}
            {form.mode === "departments" && (
              <ChipPicker
                empty="No departments set up"
                options={departments.map((d) => ({ value: String(d._id), label: d.name }))}
                value={form.departments}
                onToggle={(id) => toggle("departments", id)}
              />
            )}
            {form.mode === "positions" && (
              <ChipPicker
                empty="No positions set up"
                options={positions.map((p) => ({ value: p, label: p }))}
                value={form.positions}
                onToggle={(id) => toggle("positions", id)}
                testid="policy-position"
              />
            )}
            {form.mode === "people" && <PeoplePicker value={form.users} onChange={(users) => set({ users })} />}
            {privateToThem ? (
              <p className="text-[11px] text-slate-500 rounded-lg bg-slate-50 px-2.5 py-1.5" data-testid="policy-private-hint">
                Private: only the people chosen here can see it. Nobody else does, admins included, except in HR › Policies. The notification doesn&rsquo;t
                show the title.
              </p>
            ) : (
              <>
                <p className="text-[11px] text-slate-400">People who join later get it too. Admins and people who have left don&rsquo;t.</p>
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={form.confidential}
                    onChange={(e) => set({ confidential: e.target.checked })}
                    data-testid="policy-confidential"
                  />
                  <span>
                    <span className="font-semibold">Confidential</span>
                    <span className="block text-xs text-slate-500">
                      Only the people it is sent to can open it (admins don&rsquo;t see it in their list), and the notification doesn&rsquo;t show the title.
                    </span>
                  </span>
                </label>
              </>
            )}
          </div>
        </Field>

        <Field label="Acknowledgement" group>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-4 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                <input type="radio" checked={form.requiresAck} onChange={() => set({ requiresAck: true })} data-testid="policy-ack-yes" /> Staff must acknowledge it
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={!form.requiresAck} onChange={() => set({ requiresAck: false })} data-testid="policy-ack-no" /> Just for reading
              </label>
            </div>
            <p className="text-[11px] text-slate-400 -mt-1">
              {form.requiresAck
                ? "Each person ticks “I have read and understood”. You see who did, when, and for which version."
                : "Nobody is asked to acknowledge. You still see who was sent it and who opened it, and when."}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={form.requiresAck ? "Acknowledge by" : "Read by"} hint="Optional. After this date anyone still pending shows as overdue, and you are told once.">
                <input type="date" className={inputCls} value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
              </Field>
              {form.requiresAck && (
                <Field label="Remind automatically" hint="Sends a reminder to whoever hasn't acknowledged yet.">
                  <select
                    className={selectCls}
                    value={form.autoRemindDays}
                    onChange={(e) => set({ autoRemindDays: Number(e.target.value) })}
                    data-testid="policy-auto-remind"
                  >
                    {REMIND_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>
          </div>
        </Field>

        <Field
          label="Text"
          hint={personal ? "Type or paste the letter, or upload the signed letter as a file below." : "Type or paste the document. You can also (or instead) upload a file below."}
        >
          <textarea className={inputCls} rows={10} value={form.body} onChange={(e) => set({ body: e.target.value })} maxLength={50000} data-testid="policy-text" />
        </Field>

        <Field label="File" group hint={`PDF, image or Word file, up to ${MAX_MB} MB. PDFs and images are shown inside the page.`}>
          <div className="flex flex-wrap items-center gap-2">
            {newFile ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                <FiPaperclip className="text-slate-400" /> {newFile.name} <span className="text-[11px] text-slate-400">{fmtSize(newFile.size)} · new</span>
              </span>
            ) : policy?.file ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                <FiPaperclip className="text-slate-400" /> {policy.file.fileName}
              </span>
            ) : (
              <span className="text-sm text-slate-400">No file</span>
            )}
            <button type="button" className={btnSmall} onClick={() => fileInput.current?.click()}>
              <FiUpload /> {hasFile ? "Replace" : "Upload"}
            </button>
            {newFile && (
              <button type="button" className={btnSmall} onClick={() => setNewFile(null)}>
                Undo
              </button>
            )}
            {!newFile && policy?.file && (
              <button
                type="button"
                className={btnSmall}
                disabled={removeFile.isPending}
                onClick={() => removeFile.mutate(policy._id)}
              >
                <FiTrash2 /> Remove
              </button>
            )}
            <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" onChange={pickFile} data-testid="policy-file" />
          </div>
        </Field>

        {isPublished && (
          <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm text-slate-700">
            <input type="checkbox" className="mt-0.5" checked={form.askAgain} onChange={(e) => set({ askAgain: e.target.checked })} data-testid="policy-ask-again" />
            <span>
              <span className="font-semibold">Save as a new version (v{(policy?.version || 1) + 1}) and send it again</span>
              <span className="block text-xs text-slate-500">
                Tick this when the wording changed. Everyone is sent the new version and has to {form.requiresAck ? "acknowledge" : "open"} it again. The
                current version, and who acknowledged it, stays in the history. Leave it off for a small fix such as a typo.
              </span>
            </span>
          </label>
        )}
      </form>
    </Drawer>
  );
};

/** Toggle chips (departments, positions). */
const ChipPicker = ({ options, value, onToggle, empty, testid }) => (
  <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-100 p-2">
    {options.length === 0 && <span className="text-xs text-slate-400">{empty}</span>}
    {options.map((o) => {
      const on = value.includes(o.value);
      return (
        <button
          type="button"
          key={o.value}
          onClick={() => onToggle(o.value)}
          aria-pressed={on}
          data-testid={testid}
          className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
            on ? "bg-[#ECF3FF] text-[#3F8CFF] border-[#3F8CFF]/30" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

export default PolicyEditDrawer;
