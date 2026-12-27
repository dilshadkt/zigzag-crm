import React, { useEffect, useRef, useState } from "react";
import { FiPaperclip, FiTrash2, FiUpload } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useCreatePolicy, useRemovePolicyFile, useUpdatePolicy, useUploadPolicyFile } from "../hooks/useHr";
import { dayKey, fmtSize } from "../utils";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx";
const MAX_MB = 20;

/**
 * Add or edit a policy / notice: title, who it is for, the text and/or a file,
 * and an optional acknowledge-by date. New documents are saved as drafts;
 * Publish (in the document drawer) sends them out.
 */
const PolicyEditDrawer = ({ isOpen, onClose, policy, onSaved }) => {
  const { meta } = useHr();
  const departments = meta?.departments || [];
  const create = useCreatePolicy();
  const update = useUpdatePolicy();
  const uploadFile = useUploadPolicyFile();
  const removeFile = useRemovePolicyFile();
  const fileInput = useRef(null);
  const [form, setForm] = useState(null);
  const [newFile, setNewFile] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setForm({
      title: policy?.title || "",
      kind: policy?.kind || "policy",
      body: policy?.body || "",
      dueDate: policy?.dueDate ? dayKey(policy.dueDate) : "",
      all: policy ? policy.audience?.all !== false : true,
      departments: (policy?.audience?.departments || []).map((d) => String(d._id || d)),
      askAgain: false,
    });
    setNewFile(null);
  }, [isOpen, policy]);

  if (!form) return null;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isPublished = policy?.status === "published";
  const busy = create.isPending || update.isPending || uploadFile.isPending;
  const hasFile = Boolean(newFile || policy?.file);
  const valid = form.title.trim() && (form.all || form.departments.length) && (!isPublished || form.body.trim() || hasFile);

  const toggleDept = (id) =>
    set({ departments: form.departments.includes(id) ? form.departments.filter((d) => d !== id) : [...form.departments, id] });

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
      audience: { all: form.all, departments: form.all ? [] : form.departments },
    };
    let created = null;
    try {
      let saved;
      if (policy) {
        // Upload first, so "ask again" goes out with the new file in place
        if (newFile) await uploadFile.mutateAsync({ id: policy._id, file: newFile });
        saved = (await update.mutateAsync({ id: policy._id, ...body, askAgain: isPublished && form.askAgain })).document;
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
      title={policy ? `Edit: ${policy.title}` : "New policy or notice"}
      subtitle={policy ? "" : "Saved as a draft first. Staff see it only after you publish it."}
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
            <input className={inputCls} value={form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Privacy policy" data-testid="policy-title" />
          </Field>
          <Field label="Type">
            <select className={selectCls} value={form.kind} onChange={(e) => set({ kind: e.target.value })} data-testid="policy-kind">
              <option value="policy">Policy</option>
              <option value="notice">Notice</option>
            </select>
          </Field>
        </div>

        <Field label="Who must acknowledge it" group>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-4 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                <input type="radio" checked={form.all} onChange={() => set({ all: true })} /> All staff
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={!form.all} onChange={() => set({ all: false })} data-testid="policy-some-depts" /> Only some departments
              </label>
            </div>
            {!form.all && (
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-100 p-2">
                {departments.length === 0 && <span className="text-xs text-slate-400">No departments set up</span>}
                {departments.map((d) => {
                  const on = form.departments.includes(String(d._id));
                  return (
                    <button
                      type="button"
                      key={d._id}
                      onClick={() => toggleDept(String(d._id))}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        on ? "bg-[#ECF3FF] text-[#3F8CFF] border-[#3F8CFF]/30" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-slate-400">People who join later are asked too. Admins and people who have left are not.</p>
          </div>
        </Field>

        <Field label="Acknowledge by" hint="Optional. After this date anyone who hasn't acknowledged shows as overdue.">
          <input type="date" className={`${inputCls} sm:!w-56`} value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
        </Field>

        <Field label="Text" hint="Type or paste the policy or notice. You can also (or instead) upload a file below.">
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
              <span className="font-semibold">Ask everyone to acknowledge again</span>
              <span className="block text-xs text-slate-500">
                Tick this when the wording changed. Everyone gets a notification and earlier acknowledgements no longer count. Leave it off for a small fix such as a typo.
              </span>
            </span>
          </label>
        )}
      </form>
    </Drawer>
  );
};

export default PolicyEditDrawer;
