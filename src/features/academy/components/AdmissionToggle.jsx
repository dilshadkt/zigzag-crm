import React from "react";
import { Field, inputCls } from "../../accounts/components/ui";

/**
 * What to send as `includeAdmission`. Excluding is only recorded when there
 * was an admission fee to drop (the course has one, or the student had one);
 * a course without one simply has none.
 */
export const includeAdmissionFlag = (include, hadOne) => (include ? true : hadOne ? false : undefined);

const option = (active) =>
  `px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
    active ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
  }`;

/**
 * "Include admission fee / Exclude admission fee" with the amount when it is
 * included. `children` (e.g. "Received now") show only while included.
 */
const AdmissionToggle = ({ include, onInclude, amount, onAmount, standard = 0, children }) => (
  <div className="rounded-xl border border-slate-200 p-3 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-semibold text-slate-700">
        Admission fee
        {standard > 0 && <span className="font-normal text-xs text-slate-400"> · course standard ₹{Number(standard).toLocaleString("en-IN")}</span>}
      </p>
      <div role="radiogroup" aria-label="Admission fee" className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
        <button type="button" role="radio" aria-checked={include} className={option(include)} onClick={() => onInclude(true)}>
          Include admission fee
        </button>
        <button type="button" role="radio" aria-checked={!include} className={option(!include)} onClick={() => onInclude(false)}>
          Exclude admission fee
        </button>
      </div>
    </div>
    {include ? (
      <>
        <Field label="Amount" required hint="Added on top of the course fee, and paid before the instalments">
          <input type="number" min={0} className={inputCls} value={amount} onChange={(e) => onAmount(e.target.value)} aria-label="Admission fee amount" />
        </Field>
        {children}
      </>
    ) : (
      <p className="text-xs text-slate-500">Not charged for this student. The total payable, receipts and instalments leave it out.</p>
    )}
  </div>
);

export default AdmissionToggle;
