import React from "react";
import { DIVISIONS, STAFF_TYPES, divisionLabel, divisionOf } from "../utils/format";
import { SegmentedTabs, selectCls } from "./ui";

/** Which department a record belongs to. */
export const DivisionBadge = ({ value }) => {
  const division = divisionOf({ division: value });
  return (
    <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold ${division === "academy" ? "bg-violet-50 text-violet-700" : "bg-sky-50 text-sky-700"}`}>
      {divisionLabel(division)}
    </span>
  );
};

/** Choose the department while recording something. */
export const DivisionSelect = ({ value, onChange, disabled }) => (
  <select className={selectCls} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label="Department">
    {DIVISIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
  </select>
);

/** View one department, or all of them (""). */
export const DivisionFilter = ({ value, onChange }) => (
  <div role="group" aria-label="Department">
    <SegmentedTabs value={value} onChange={onChange} tabs={[{ value: "", label: "All" }, ...DIVISIONS]} />
  </div>
);

/** Permanent staff or intern, told apart at a glance. */
export const StaffTypeBadge = ({ type }) => {
  const t = STAFF_TYPES[type] || STAFF_TYPES.permanent;
  return <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold ${t.cls}`}>{t.label}</span>;
};
