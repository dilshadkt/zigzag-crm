import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FiAlertCircle, FiCheckCircle, FiTrash2, FiUpload } from "react-icons/fi";
import useLightTheme from "../../academy/useLightTheme";
import { candidateFormApi } from "../api/hrApi";
import DetailsFields from "../components/DetailsFields";
import { btnGhost, btnPrimary, selectCls, StatusBadge } from "../../accounts/components/ui";
import { DOC_STATUS, DOC_TYPE_LABELS, errorMessage, fmtDay, fmtSize } from "../utils";

const MAX_MB = 5;

/**
 * Public page opened from the link HR sends a candidate. No login: the token
 * in the address is the only key. Details save as they go; Submit locks the
 * form until HR asks for changes.
 */
const CandidateDetailsForm = () => {
  useLightTheme();
  const { token } = useParams();
  const queryClient = useQueryClient();
  const key = ["candidate-form", token];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => candidateFormApi.view(token), retry: false });
  const form = data?.form;
  const [details, setDetails] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [docType, setDocType] = useState("id_proof");
  const fileRef = useRef(null);

  useEffect(() => {
    if (form && !dirty) setDetails(form.details || {});
  }, [form, dirty]);

  const setForm = (res) => queryClient.setQueryData(key, res);
  const save = useMutation({
    mutationFn: (d) => candidateFormApi.save({ token, details: d }),
    onSuccess: (res) => {
      setDirty(false);
      setForm(res);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const upload = useMutation({
    mutationFn: (file) => candidateFormApi.upload({ token, file, type: docType }),
    onSuccess: (res) => {
      setForm(res);
      toast.success("Uploaded");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const removeDoc = useMutation({
    mutationFn: (docId) => candidateFormApi.removeDocument({ token, docId }),
    onSuccess: setForm,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const submit = useMutation({
    mutationFn: async () => {
      if (dirty) await candidateFormApi.save({ token, details });
      return candidateFormApi.submit(token);
    },
    onSuccess: (res) => {
      setDirty(false);
      setForm(res);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const shell = (children) => (
    <div className="min-h-screen bg-[#F4F9FD] text-[#0A1629]">
      <div className="max-w-2xl mx-auto px-4 py-6 md:py-10">{children}</div>
    </div>
  );

  if (isLoading) return shell(<p className="text-center text-sm text-slate-500 py-20">Loading…</p>);
  if (error || !form) {
    return shell(
      <div className="bg-white rounded-2xl p-8 text-center">
        <FiAlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
        <p className="text-base font-semibold mt-3">{errorMessage(error) || "This link is not valid."}</p>
        <p className="text-sm text-slate-500 mt-1">Contact the HR team who sent it.</p>
      </div>
    );
  }

  const editable = form.editable;

  return shell(
    <>
      <header className="mb-5">
        <p className="text-xs font-semibold text-[#3F8CFF] uppercase tracking-wide">{form.companyName}</p>
        <h1 className="text-xl md:text-2xl font-bold mt-1">Hi {form.name}, please fill in your details</h1>
        <p className="text-sm text-slate-500 mt-1">
          For {form.jobTitle}. Your details are saved as you go and only shared with HR.
          {form.expiresAt && editable ? ` This link works until ${fmtDay(form.expiresAt)}.` : ""}
        </p>
      </header>

      {!editable && (
        <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-2xl p-4 mb-4 flex gap-3" data-testid="candidate-form-locked">
          <FiCheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-sm">{form.message}</p>
        </div>
      )}
      {editable && form.changeNote && (
        <div className="bg-amber-50 border border-amber-100 text-amber-800 rounded-2xl p-4 mb-4">
          <p className="text-sm font-semibold">HR asked for changes</p>
          <p className="text-sm mt-0.5">{form.changeNote}</p>
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 md:p-6">
        {details && (
          <DetailsFields
            value={details}
            disabled={!editable}
            onChange={(next) => {
              setDetails(next);
              setDirty(true);
            }}
          />
        )}
        {editable && (
          <div className="flex items-center justify-end gap-3 mt-6">
            {dirty && <span className="text-xs text-slate-400">Not saved yet</span>}
            <button className={btnGhost} disabled={!dirty || save.isPending} onClick={() => save.mutate(details)}>
              {save.isPending ? "Saving…" : "Save"}
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl p-5 md:p-6 mt-4">
        <h3 className="text-sm font-bold text-slate-800">Documents</h3>
        <p className="text-[11px] text-slate-500">PDF or photo, up to {MAX_MB} MB each. An ID proof is needed; add certificates and your last payslip if you have them.</p>
        <ul className="divide-y divide-slate-50 mt-3">
          {form.documents.map((d) => (
            <li key={d._id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-700">{d.label || DOC_TYPE_LABELS[d.type] || d.type}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {d.fileName} · {fmtSize(d.size)}
                </p>
                {d.status === "rejected" && d.note && <p className="text-[11px] text-red-600">HR: {d.note}</p>}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={d.status} map={{ ...DOC_STATUS, pending: { label: "Sent", cls: "bg-slate-100 text-slate-600" } }} />
                {editable && d.status !== "verified" && (
                  <button className="text-slate-400 hover:text-red-600" onClick={() => removeDoc.mutate(d._id)} aria-label="Remove">
                    <FiTrash2 />
                  </button>
                )}
              </div>
            </li>
          ))}
          {!form.documents.length && <li className="py-3 text-xs text-slate-400">Nothing uploaded yet.</li>}
        </ul>
        {editable && (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <select className={`${selectCls} !w-auto`} value={docType} onChange={(e) => setDocType(e.target.value)} aria-label="Document type">
              {form.documentTypes.map((t) => (
                <option key={t} value={t}>
                  {DOC_TYPE_LABELS[t] || t}
                </option>
              ))}
            </select>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              className="hidden"
              data-testid="candidate-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > MAX_MB * 1024 * 1024) return toast.error(`The file is larger than ${MAX_MB} MB`);
                upload.mutate(file);
              }}
            />
            <button className={btnGhost} onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
              <FiUpload /> {upload.isPending ? "Uploading…" : "Upload"}
            </button>
          </div>
        )}
      </div>

      {editable && (
        <div className="bg-white rounded-2xl p-5 md:p-6 mt-4">
          {form.missing?.length > 0 && !dirty && <p className="text-xs text-amber-700 mb-3">Still needed: {form.missing.join(", ")}.</p>}
          <button className={`${btnPrimary} w-full`} disabled={submit.isPending} onClick={() => submit.mutate()} data-testid="candidate-submit">
            {submit.isPending ? "Sending…" : "Send my details to HR"}
          </button>
          <p className="text-[11px] text-slate-400 text-center mt-2">After sending you can't change them unless HR asks.</p>
        </div>
      )}
    </>
  );
};

export default CandidateDetailsForm;
