import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { FiAlertTriangle } from "react-icons/fi";
import { Drawer, Field, btnGhost, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useHr } from "../context";
import { hrApi } from "../api/hrApi";
import { useCreateCandidate, useHrStaff, useJobs, useUpdateCandidate, useUploadResume } from "../hooks/useHr";
import { SOURCE_LABELS, STAGE, errorMessage } from "../utils";

const blank = (jobId) => ({
  name: "",
  phone: "",
  email: "",
  job: jobId || "",
  source: "other",
  referredBy: "",
  location: "",
  experienceYears: "",
  currentSalary: "",
  expectedSalary: "",
  noticePeriodDays: "",
  skills: "",
  notes: "",
});

const fromCandidate = (c) => ({
  name: c.name || "",
  phone: c.phone || "",
  email: c.email || "",
  job: c.job?._id || c.job || "",
  source: c.source || "other",
  referredBy: c.referredBy?._id || c.referredBy || "",
  location: c.location || "",
  experienceYears: c.experienceYears ?? "",
  currentSalary: c.currentSalary ?? "",
  expectedSalary: c.expectedSalary ?? "",
  noticePeriodDays: c.noticePeriodDays ?? "",
  skills: (c.skills || []).join(", "),
  notes: c.notes || "",
});

/** Warns while typing when the phone or email is already known. */
const useDuplicates = (phone, email, excludeId, enabled) => {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const digits = String(phone || "").replace(/\D/g, "");
    if (digits.length < 6 && !/\S+@\S+\.\S+/.test(email || "")) {
      setResult(null);
      return undefined;
    }
    const t = setTimeout(() => {
      hrApi
        .duplicates({ phone, email, exclude: excludeId })
        .then(setResult)
        .catch(() => setResult(null));
    }, 400);
    return () => clearTimeout(t);
  }, [phone, email, excludeId, enabled]);
  return result;
};

const CandidateDrawer = ({ isOpen, onClose, candidate, defaultJob, onCreated }) => {
  const { meta } = useHr();
  const { data: jobsData } = useJobs({ status: candidate ? "all" : "open" });
  const { data: staffData } = useHrStaff();
  const [form, setForm] = useState(blank(defaultJob));
  const [resume, setResume] = useState(null);
  const create = useCreateCandidate();
  const update = useUpdateCandidate();
  const uploadResume = useUploadResume();
  const busy = create.isPending || update.isPending || uploadResume.isPending;
  const dupes = useDuplicates(form.phone, form.email, candidate?._id, isOpen);

  useEffect(() => {
    if (isOpen) {
      setForm(candidate ? fromCandidate(candidate) : blank(defaultJob));
      setResume(null);
    }
  }, [isOpen, candidate, defaultJob]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, skills: form.skills };
    try {
      if (candidate) {
        await update.mutateAsync({ id: candidate._id, ...body });
        onClose();
        return;
      }
      const res = await create.mutateAsync(body);
      const id = res?.candidate?._id;
      if (resume && id) {
        try {
          await uploadResume.mutateAsync({ id, file: resume });
        } catch {
          toast.error("Candidate added, but the resume didn't upload. Add it from their page.");
        }
      }
      onClose();
      if (id) onCreated?.(id);
    } catch {
      // toast already shown by the mutation
    }
  };

  const jobs = jobsData?.jobs || [];
  const hasDupes = dupes && (dupes.candidates?.length || dupes.staff?.length);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={candidate ? "Edit candidate" : "Add candidate"}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="hr-candidate-form" className={btnPrimary} disabled={busy || !form.name.trim() || !form.job}>
            {busy ? "Saving…" : candidate ? "Save" : "Add candidate"}
          </button>
        </>
      }
    >
      <form id="hr-candidate-form" onSubmit={submit} className="space-y-4">
        <Field label="Job" required>
          <select className={selectCls} value={form.job} onChange={set("job")} disabled={Boolean(candidate?.convertedTo)}>
            <option value="">Choose a job opening</option>
            {jobs.map((j) => (
              <option key={j._id} value={j._id}>
                {j.title}
                {j.status !== "open" ? ` (${j.status.replace("_", " ")})` : ""}
              </option>
            ))}
          </select>
          {!jobs.length && <span className="block text-[11px] text-amber-600 mt-1">Add an open job first (Jobs tab).</span>}
        </Field>
        <Field label="Full name" required>
          <input className={inputCls} value={form.name} onChange={set("name")} autoFocus={!candidate} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone" hint="Phone or email is needed">
            <input className={inputCls} value={form.phone} onChange={set("phone")} inputMode="tel" />
          </Field>
          <Field label="Email">
            <input type="email" className={inputCls} value={form.email} onChange={set("email")} />
          </Field>
        </div>

        {hasDupes ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800" data-testid="hr-duplicate-warning">
            <p className="font-semibold flex items-center gap-1.5">
              <FiAlertTriangle /> Same phone or email found
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {dupes.staff?.map((s) => (
                <li key={s._id}>
                  Staff: {s.name}
                  {s.position ? ` (${s.position})` : ""}
                  {s.former ? " · former employee" : ""}
                </li>
              ))}
              {dupes.candidates?.map((c) => (
                <li key={c._id}>
                  Candidate: {c.name} for {c.job || "a job"} · {STAGE[c.stage]?.label || c.stage}
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-amber-700">You can still save if this is a new application.</p>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Source">
            <select className={selectCls} value={form.source} onChange={set("source")}>
              {(meta?.sources || Object.keys(SOURCE_LABELS)).map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABELS[s] || s}
                </option>
              ))}
            </select>
          </Field>
          {form.source === "referral" ? (
            <Field label="Referred by">
              <select className={selectCls} value={form.referredBy} onChange={set("referredBy")}>
                <option value="">Choose staff</option>
                {(staffData?.staff || []).map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label="Location">
              <input className={inputCls} value={form.location} onChange={set("location")} />
            </Field>
          )}
          <Field label="Experience (years)">
            <input type="number" min={0} max={60} step="0.5" className={inputCls} value={form.experienceYears} onChange={set("experienceYears")} />
          </Field>
          <Field label="Notice period (days)">
            <input type="number" min={0} max={365} className={inputCls} value={form.noticePeriodDays} onChange={set("noticePeriodDays")} />
          </Field>
          <Field label="Current salary (₹/month)">
            <input type="number" min={0} className={inputCls} value={form.currentSalary} onChange={set("currentSalary")} />
          </Field>
          <Field label="Expected salary (₹/month)">
            <input type="number" min={0} className={inputCls} value={form.expectedSalary} onChange={set("expectedSalary")} />
          </Field>
        </div>
        <Field label="Skills" hint="Separate with commas">
          <input className={inputCls} value={form.skills} onChange={set("skills")} placeholder="Photoshop, Illustrator" />
        </Field>
        <Field label="Notes">
          <textarea className={inputCls} rows={3} value={form.notes} onChange={set("notes")} />
        </Field>
        {!candidate && (
          <Field label="Resume" hint="PDF, DOC or DOCX, up to 10 MB">
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && file.size > 10 * 1024 * 1024) {
                  toast.error("The resume is larger than 10 MB");
                  e.target.value = "";
                  return;
                }
                setResume(file || null);
              }}
            />
          </Field>
        )}
        {(create.error || update.error) && <p className="text-xs text-red-600">{errorMessage(create.error || update.error)}</p>}
      </form>
    </Drawer>
  );
};

export default CandidateDrawer;
