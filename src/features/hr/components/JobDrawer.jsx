import React, { useEffect, useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useCreateJob, useHrStaff, useUpdateJob } from "../hooks/useHr";
import { JOB_STATUS } from "../utils";

const blank = (meta) => ({
  title: "",
  position: "",
  department: "",
  division: "",
  employmentType: "permanent",
  openings: 1,
  location: "",
  salaryRange: "",
  description: "",
  experience: "",
  applyBy: "",
  showOnWebsite: true,
  hiringManager: "",
  status: "open",
  criteria: (meta?.defaultCriteria || []).map((c) => ({ ...c })),
  rounds: (meta?.defaultRounds || []).map((r) => ({ ...r })),
});

const fromJob = (job) => ({
  title: job.title || "",
  position: job.position || "",
  department: job.department?._id || job.department || "",
  division: job.division || "",
  employmentType: job.employmentType || "permanent",
  openings: job.openings || 1,
  location: job.location || "",
  salaryRange: job.salaryRange || "",
  experience: job.experience || "",
  applyBy: job.applyBy ? String(job.applyBy).slice(0, 10) : "",
  showOnWebsite: job.showOnWebsite !== false,
  description: job.description || "",
  hiringManager: job.hiringManager?._id || job.hiringManager || "",
  status: job.status || "open",
  criteria: (job.criteria || []).map((c) => ({ ...c })),
  rounds: (job.rounds || []).map((r) => ({ ...r })),
});

/** A small editable list of labels (marking points or interview rounds). */
const ListEditor = ({ items, field, placeholder, onChange, max }) => (
  <div className="space-y-2">
    {items.map((item, i) => (
      <div key={i} className="flex gap-2">
        <input
          className={inputCls}
          value={item[field]}
          placeholder={placeholder}
          onChange={(e) => onChange(items.map((it, j) => (j === i ? { ...it, [field]: e.target.value } : it)))}
        />
        <button
          type="button"
          className="w-10 shrink-0 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 flex items-center justify-center"
          onClick={() => onChange(items.filter((_, j) => j !== i))}
          aria-label="Remove"
          disabled={items.length <= 1}
        >
          <FiTrash2 className="w-4 h-4" />
        </button>
      </div>
    ))}
    {items.length < max && (
      <button type="button" className={btnSmall} onClick={() => onChange([...items, { [field]: "" }])}>
        <FiPlus /> Add
      </button>
    )}
  </div>
);

const JobDrawer = ({ isOpen, onClose, job }) => {
  const { meta } = useHr();
  const { data: staffData } = useHrStaff();
  const [form, setForm] = useState(() => blank(meta));
  const create = useCreateJob();
  const update = useUpdateJob();
  const busy = create.isPending || update.isPending;

  useEffect(() => {
    if (isOpen) setForm(job ? fromJob(job) : blank(meta));
  }, [isOpen, job, meta]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));

  const submit = (e) => {
    e.preventDefault();
    const body = {
      ...form,
      openings: Number(form.openings) || 1,
      criteria: form.criteria.filter((c) => c.label.trim()),
      rounds: form.rounds.filter((r) => r.name.trim()),
    };
    if (job) update.mutate({ id: job._id, ...body }, { onSuccess: onClose });
    else create.mutate(body, { onSuccess: onClose });
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={job ? "Edit job" : "New job opening"}
      subtitle="Candidates are added against a job. Interviewers mark them on the points below."
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="hr-job-form" className={btnPrimary} disabled={busy || !form.title.trim()}>
            {busy ? "Saving…" : job ? "Save job" : "Add job"}
          </button>
        </>
      }
    >
      <form id="hr-job-form" onSubmit={submit} className="space-y-4">
        <Field label="Job title" required>
          <input className={inputCls} value={form.title} onChange={set("title")} placeholder="e.g. Graphic Designer" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <select className={selectCls} value={form.employmentType} onChange={set("employmentType")}>
              <option value="permanent">Permanent staff</option>
              <option value="intern">Internship</option>
            </select>
          </Field>
          <Field label="Openings">
            <input type="number" min={1} max={500} className={inputCls} value={form.openings} onChange={set("openings")} />
          </Field>
          <Field label="Position (given on joining)" hint="Sets their permissions in the CRM">
            <select className={selectCls} value={form.position} onChange={set("position")}>
              <option value="">Choose later</option>
              {(meta?.positions || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Team">
            <select className={selectCls} value={form.department} onChange={set("department")}>
              <option value="">None</option>
              {(meta?.departments || []).map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Agency or Academy">
            <select className={selectCls} value={form.division} onChange={set("division")}>
              <option value="">Not set</option>
              <option value="agency">Agency</option>
              <option value="academy">Academy</option>
            </select>
          </Field>
          <Field label="Hiring manager">
            <select className={selectCls} value={form.hiringManager} onChange={set("hiringManager")}>
              <option value="">None</option>
              {(staffData?.staff || []).map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                  {s.position ? ` · ${s.position}` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Location">
            <input className={inputCls} value={form.location} onChange={set("location")} placeholder="e.g. Calicut office" />
          </Field>
          <Field label="Salary range">
            <input className={inputCls} value={form.salaryRange} onChange={set("salaryRange")} placeholder="e.g. ₹15,000 – ₹20,000" />
          </Field>
          {job && (
            <Field label="Status">
              <select className={selectCls} value={form.status} onChange={set("status")}>
                {Object.entries(JOB_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Experience">
            <input className={inputCls} value={form.experience} onChange={set("experience")} placeholder="e.g. 1-2 years, or Freshers" />
          </Field>
          <Field label="Apply by" hint="The website hides the job after this day">
            <input type="date" className={inputCls} value={form.applyBy} onChange={set("applyBy")} />
          </Field>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={form.showOnWebsite}
            onChange={(e) => setForm((f) => ({ ...f, showOnWebsite: e.target.checked }))}
          />
          <span>
            Show on the website careers page
            <span className="block text-[11px] text-slate-400">While the job is Open. Visitors see the title, type, location, experience and description, never the salary.</span>
          </span>
        </label>
        <Field label="Description">
          <textarea className={inputCls} rows={4} value={form.description} onChange={set("description")} placeholder="Duties, skills needed, timings…" />
        </Field>
        <Field label="Interview rounds" hint="Interviews are booked against these rounds.">
          <ListEditor items={form.rounds} field="name" placeholder="Round name" max={10} onChange={(rounds) => setForm((f) => ({ ...f, rounds }))} />
        </Field>
        <Field label="Marking points (1 to 5 each)" hint="What interviewers mark. Interviews already booked keep the points they were booked with.">
          <ListEditor items={form.criteria} field="label" placeholder="e.g. Communication" max={12} onChange={(criteria) => setForm((f) => ({ ...f, criteria }))} />
        </Field>
      </form>
    </Drawer>
  );
};

export default JobDrawer;
