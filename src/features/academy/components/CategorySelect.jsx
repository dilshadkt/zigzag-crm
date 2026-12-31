import React from "react";
import { Field, selectCls } from "../../accounts/components/ui";

/** The task category of faculty work. It decides the points the task earns. */
const CategorySelect = ({ categories = [], value, onChange, className }) => (
  <Field label="Task category" hint="Sets the points" className={className}>
    <select className={selectCls} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">No category</option>
      {categories.map((c) => (
        <option key={c._id} value={c._id}>
          {c.name} · {c.points} pts{c.department ? ` · ${c.department}` : ""}
        </option>
      ))}
    </select>
    {!value && <p className="mt-1 text-xs text-amber-700">Without a category the task earns only the flat fallback points.</p>}
  </Field>
);

export default CategorySelect;
