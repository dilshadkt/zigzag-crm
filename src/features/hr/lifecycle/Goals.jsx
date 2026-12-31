import React, { useState } from "react";
import { Card, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { dayKey, fmtDay } from "../utils";

const FIELDS = [
  ["action", "Action"],
  ["support", "Support needed"],
  ["training", "Training"],
  ["reviewNote", "Measured review"],
];
const EMPTY = { title: "", action: "", training: "", support: "", dueDate: "" };

/** Development / training plan. For interns this is their training plan. */
const Goals = ({ data, write }) => {
  const { access, goals, employee } = data;
  const lead = access.manage || access.manager;
  const [form, setForm] = useState(EMPTY);
  if (!goals.length && !lead) return null;

  return (
    <Card title={employee.employmentType === "intern" ? "Training plan" : "Development goals"}>
      <ul className="space-y-2">
        {goals.map((g) => {
          const change = (body) => write.mutate({ path: `/goals/${g._id}`, body });
          const input = (key, label, editable) => (
            <input
              key={key}
              className={inputCls}
              placeholder={label}
              aria-label={label}
              title={label}
              defaultValue={g[key] || ""}
              disabled={!editable}
              onBlur={(e) => e.target.value !== (g[key] || "") && change({ [key]: e.target.value })}
            />
          );
          return (
            <li key={g._id} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-sm font-semibold text-slate-700">
                  {g.title}
                  {g.dueDate && <span className="text-[11px] font-normal text-slate-400"> · due {fmtDay(dayKey(g.dueDate))}</span>}
                </p>
                <select className={`${selectCls} !w-auto`} value={g.status} disabled={!lead} onChange={(e) => change({ status: e.target.value })} aria-label="Goal status">
                  <option value="open">Open</option>
                  <option value="done">Done</option>
                  <option value="dropped">Dropped</option>
                </select>
              </div>
              <div className="grid md:grid-cols-2 gap-2">
                {FIELDS.map(([key, label]) => input(key, label, lead))}
                {input("progress", "Progress (employee)", lead || access.self)}
              </div>
            </li>
          );
        })}
      </ul>
      {lead && (
        <div className="grid md:grid-cols-[1fr_1fr_1fr_150px_auto] gap-2 mt-3">
          {["title", "action", "training"].map((key) => (
            <input
              key={key}
              className={inputCls}
              placeholder={key === "title" ? "New goal" : key === "action" ? "Action" : "Training"}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          ))}
          <input type="date" className={inputCls} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} aria-label="Goal due date" />
          <button className={btnPrimary} disabled={!form.title.trim()} onClick={() => write.mutate({ path: "/goals", method: "post", body: form }, { onSuccess: () => setForm(EMPTY) })}>
            Add
          </button>
        </div>
      )}
    </Card>
  );
};

export default Goals;
