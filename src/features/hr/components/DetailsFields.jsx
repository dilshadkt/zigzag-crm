import React from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { Field, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { dayKey } from "../utils";

const Section = ({ title, children, hint }) => (
  <section className="space-y-3">
    <div>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
    {children}
  </section>
);

const Rows = ({ rows, fields, onChange, addLabel, disabled }) => (
  <div className="space-y-3">
    {rows.map((row, i) => (
      <div key={i} className="rounded-xl border border-slate-100 p-3 grid grid-cols-2 gap-2 relative">
        {fields.map((f) => (
          <Field key={f.key} label={f.label} className={f.wide ? "col-span-2" : ""}>
            <input
              className={inputCls}
              value={row[f.key] || ""}
              disabled={disabled}
              placeholder={f.placeholder}
              onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, [f.key]: e.target.value } : r)))}
            />
          </Field>
        ))}
        {!disabled && (
          <button
            type="button"
            className="absolute top-2 right-2 text-slate-300 hover:text-red-600"
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
            aria-label="Remove row"
          >
            <FiTrash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    ))}
    {!disabled && rows.length < 10 && (
      <button type="button" className={btnSmall} onClick={() => onChange([...rows, {}])}>
        <FiPlus /> {addLabel}
      </button>
    )}
  </div>
);

/**
 * The candidate's personal, address, education, work, ID and bank details.
 * Controlled: `value` is the details object, `onChange` gets the next one.
 */
const DetailsFields = ({ value, onChange, disabled = false }) => {
  const d = value || {};
  const set = (key) => (e) => onChange({ ...d, [key]: e.target.value });
  const text = (key, label, props = {}) => (
    <Field label={label} className={props.wide ? "col-span-2" : ""} required={props.required}>
      <input className={inputCls} value={d[key] || ""} onChange={set(key)} disabled={disabled} {...props.input} />
    </Field>
  );

  return (
    <div className="space-y-6">
      <Section title="Personal">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date of birth" required>
            <input type="date" className={inputCls} value={d.dob ? dayKey(d.dob) || String(d.dob).slice(0, 10) : ""} onChange={set("dob")} disabled={disabled} />
          </Field>
          <Field label="Gender">
            <select className={selectCls} value={d.gender || ""} onChange={set("gender")} disabled={disabled}>
              <option value="">—</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </Field>
          {text("fatherName", "Father's / guardian's name")}
          {text("maritalStatus", "Marital status")}
          {text("altPhone", "Another phone number", { input: { inputMode: "tel" } })}
        </div>
      </Section>

      <Section title="Address">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Current address" className="col-span-2" required>
            <textarea className={inputCls} rows={2} value={d.currentAddress || ""} onChange={set("currentAddress")} disabled={disabled} />
          </Field>
          <Field label="Permanent address" className="col-span-2">
            <textarea className={inputCls} rows={2} value={d.permanentAddress || ""} onChange={set("permanentAddress")} disabled={disabled} placeholder="Leave empty if the same" />
          </Field>
          {text("city", "City")}
          {text("state", "State")}
          {text("pincode", "PIN code", { input: { inputMode: "numeric", maxLength: 6 } })}
        </div>
      </Section>

      <Section title="Emergency contact">
        <div className="grid grid-cols-2 gap-3">
          {text("emergencyName", "Name", { required: true })}
          {text("emergencyRelation", "Relation")}
          {text("emergencyPhone", "Phone", { required: true, input: { inputMode: "tel" } })}
        </div>
      </Section>

      <Section title="Education" hint="Highest first">
        <Rows
          rows={d.education || []}
          disabled={disabled}
          addLabel="Add education"
          onChange={(education) => onChange({ ...d, education })}
          fields={[
            { key: "qualification", label: "Course", placeholder: "e.g. BCom" },
            { key: "institution", label: "College / school" },
            { key: "year", label: "Year passed" },
            { key: "score", label: "Mark / grade" },
          ]}
        />
      </Section>

      <Section title="Work experience" hint="Leave empty if this is your first job">
        <Rows
          rows={d.experience || []}
          disabled={disabled}
          addLabel="Add a job"
          onChange={(experience) => onChange({ ...d, experience })}
          fields={[
            { key: "company", label: "Company" },
            { key: "role", label: "Role" },
            { key: "from", label: "From", placeholder: "e.g. Jan 2023" },
            { key: "to", label: "To", placeholder: "e.g. Mar 2025" },
            { key: "salary", label: "Monthly salary" },
            { key: "reasonForLeaving", label: "Why you left", wide: true },
          ]}
        />
      </Section>

      <Section title="ID and bank" hint="Used for salary and statutory records. Only the last 4 digits of Aadhaar are kept.">
        <div className="grid grid-cols-2 gap-3">
          {text("pan", "PAN", { input: { maxLength: 10, style: { textTransform: "uppercase" } } })}
          {text("aadhaarLast4", "Aadhaar (last 4 digits)", { input: { inputMode: "numeric", maxLength: 14 } })}
          {text("uan", "UAN (PF number), if any")}
          {text("bankAccountName", "Name on bank account")}
          {text("bankName", "Bank")}
          {text("bankAccountNumber", "Account number", { input: { inputMode: "numeric" } })}
          {text("bankIfsc", "IFSC", { input: { maxLength: 11, style: { textTransform: "uppercase" } } })}
          {text("upiId", "UPI ID")}
        </div>
      </Section>
    </div>
  );
};

export default DetailsFields;
