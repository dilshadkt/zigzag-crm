import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { FiCopy } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Modal from "../../../components/shared/modal";
import { Drawer, Field, Spinner, btnGhost, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useConvert, useConvertPrefill, useHrStaff } from "../hooks/useHr";
import { dayKey, fmtMoney, waLink } from "../utils";

const loginUrl = () => `${window.location.origin}/auth/signin`;

/** The new login, shown once right after it is created. */
export const StaffCredentials = ({ result, onClose }) => {
  if (!result) return null;
  const e = result.employee;
  const text = `Your CRM login\n${loginUrl()}\nEmail: ${e.email}\nPassword: ${result.password}\nPlease change the password after you sign in.`;
  return (
    <Modal isOpen onClose={onClose} title={`${e.name} is now staff`}>
      <div className="pt-4 space-y-4">
        {result.password ? (
          <>
            <p className="text-sm text-slate-600">Share the login with them. The password is shown only now.</p>
            <pre className="rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm whitespace-pre-wrap break-all select-all" data-testid="hr-staff-credentials">
              {text}
            </pre>
          </>
        ) : (
          <p className="text-sm text-slate-600">The candidate is linked to the existing account {e.email}.</p>
        )}
        {result.salaryCreated && <p className="text-xs text-slate-500">A salary structure was added from the offer. Check it in Accounts › Payroll.</p>}
        {result.jobFilled && <p className="text-xs text-slate-500">All openings of this job are filled, so the job is now marked Filled.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {result.password && (
            <>
              <button className={btnGhost} onClick={() => navigator.clipboard?.writeText(text).then(() => toast.success("Copied"), () => toast.error("Couldn't copy"))}>
                <FiCopy /> Copy
              </button>
              {e.phone && (
                <a className={btnGhost} href={waLink(e.phone, text)} target="_blank" rel="noreferrer">
                  <FaWhatsapp className="text-emerald-600" /> WhatsApp
                </a>
              )}
            </>
          )}
          <a className={btnGhost} href={`/employees/${e._id}`}>
            Open profile
          </a>
          <button className={btnPrimary} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
};

const ConvertDrawer = ({ isOpen, onClose, candidate, onConverted }) => {
  const { meta } = useHr();
  const { data, isLoading } = useConvertPrefill(candidate?._id, isOpen);
  const { data: staffData } = useHrStaff();
  const convert = useConvert();
  const [form, setForm] = useState(null);
  const [linkUserId, setLinkUserId] = useState("");

  useEffect(() => {
    if (!isOpen || !data?.prefill) return;
    const p = data.prefill;
    setForm({
      ...p,
      joiningDate: p.joiningDate ? dayKey(p.joiningDate) : "",
      internshipEndDate: p.internshipEndDate ? dayKey(p.internshipEndDate) : "",
      amount: p.amount ?? "",
      createSalary: Boolean(p.amount),
      mentor: "",
    });
    setLinkUserId("");
  }, [isOpen, data]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const intern = form?.employmentType === "intern";
  const matches = data?.matches || [];

  const submit = (e) => {
    e.preventDefault();
    convert.mutate(
      {
        id: candidate._id,
        ...form,
        amount: form.amount === "" ? undefined : Number(form.amount),
        probationMonths: Number(form.probationMonths) || 3,
        linkUserId: linkUserId || undefined,
      },
      {
        onSuccess: (res) => {
          onClose();
          onConverted?.(res);
        },
      }
    );
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={`Make ${candidate?.name || ""} staff`}
      subtitle="Creates their CRM login. Details come from the job and the offer; change anything before saving."
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="hr-convert-form" className={btnPrimary} disabled={!form || convert.isPending} data-testid="hr-convert-submit">
            {convert.isPending ? "Creating…" : linkUserId ? "Link account" : "Create staff login"}
          </button>
        </>
      }
    >
      {isLoading || !form ? (
        <Spinner />
      ) : (
        <form id="hr-convert-form" onSubmit={submit} className="space-y-4">
          {matches.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 space-y-2">
              <p className="font-semibold">An account with the same email or phone already exists</p>
              <label className="flex items-center gap-2">
                <input type="radio" name="link" checked={!linkUserId} onChange={() => setLinkUserId("")} />
                Create a new login anyway
              </label>
              {matches.map((m) => (
                <label key={m._id} className="flex items-center gap-2">
                  <input type="radio" name="link" checked={linkUserId === String(m._id)} onChange={() => setLinkUserId(String(m._id))} disabled={Boolean(m.linkedCandidate)} />
                  Use {m.name} ({m.email || m.phone}){m.former ? ", former employee: they rejoin" : ""}
                  {m.linkedCandidate ? " · already linked" : ""}
                </label>
              ))}
            </div>
          )}

          {!linkUserId && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="First name" required>
                <input className={inputCls} value={form.firstName} onChange={set("firstName")} />
              </Field>
              <Field label="Last name" required>
                <input className={inputCls} value={form.lastName} onChange={set("lastName")} />
              </Field>
              <Field label="Email (login)" required>
                <input type="email" className={inputCls} value={form.email} onChange={set("email")} />
              </Field>
              <Field label="Phone">
                <input className={inputCls} value={form.phone} onChange={set("phone")} />
              </Field>
              <Field label="Position" required hint="Sets their permissions">
                <select className={selectCls} value={form.position} onChange={set("position")}>
                  <option value="">Choose</option>
                  {(meta?.positions || []).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Experience level">
                <select className={selectCls} value={form.level} onChange={set("level")}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </Field>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <select className={selectCls} value={form.employmentType} onChange={set("employmentType")}>
                <option value="permanent">Permanent staff</option>
                <option value="intern">Intern</option>
              </select>
            </Field>
            <Field label="Joining date" required>
              <input type="date" className={inputCls} value={form.joiningDate} onChange={set("joiningDate")} />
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
            {intern ? (
              <>
                <Field label="Internship ends" required>
                  <input type="date" className={inputCls} value={form.internshipEndDate} onChange={set("internshipEndDate")} />
                </Field>
                <Field label="Mentor">
                  <select className={selectCls} value={form.mentor} onChange={set("mentor")}>
                    <option value="">None</option>
                    {(staffData?.staff || []).map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            ) : (
              !linkUserId && (
                <>
                  <label className="flex items-center gap-2 text-sm text-slate-700 col-span-2 sm:col-span-1">
                    <input type="checkbox" checked={form.onProbation} onChange={set("onProbation")} />
                    Start on probation
                  </label>
                  {form.onProbation && (
                    <Field label="Probation (months)">
                      <input type="number" min={1} max={24} className={inputCls} value={form.probationMonths} onChange={set("probationMonths")} />
                    </Field>
                  )}
                </>
              )
            )}
          </div>

          <div className="rounded-xl border border-slate-100 p-3 space-y-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.createSalary} onChange={set("createSalary")} />
              Add a salary structure in Payroll
            </label>
            {form.createSalary && (
              <Field label={intern ? "Stipend (₹/month)" : "Monthly salary (₹)"} hint={form.hasBankDetails ? "Bank, PAN and UAN details from the candidate form are copied too." : undefined}>
                <input type="number" min={0} className={inputCls} value={form.amount} onChange={set("amount")} />
              </Field>
            )}
            {form.createSalary && form.amount && <p className="text-[11px] text-slate-400">Basic pay {fmtMoney(Number(form.amount))}; split into HRA and allowances later in Payroll if needed.</p>}
          </div>
        </form>
      )}
    </Drawer>
  );
};

export default ConvertDrawer;
