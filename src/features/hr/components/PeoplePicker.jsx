import { useMemo, useState } from "react";
import { FiSearch, FiX } from "react-icons/fi";
import { inputCls } from "../../accounts/components/ui";
import { useHrStaff } from "../hooks/useHr";

/**
 * Choose staff members (role employee only: admins are never asked).
 * `value` is a list of user ids.
 */
const PeoplePicker = ({ value, onChange }) => {
  const { data, isLoading } = useHrStaff();
  const [q, setQ] = useState("");
  const staff = useMemo(() => (data?.staff || []).filter((s) => !s.role || s.role === "employee"), [data]);
  const chosen = new Set((value || []).map(String));
  const byId = new Map(staff.map((s) => [String(s._id), s]));
  const query = q.trim().toLowerCase();
  const matches = staff.filter((s) => !query || [s.name, s.position, s.email].some((v) => String(v || "").toLowerCase().includes(query)));

  const toggle = (id) => onChange(chosen.has(id) ? value.filter((v) => String(v) !== id) : [...(value || []), id]);

  return (
    <div className="rounded-xl border border-slate-100 p-2 space-y-2" data-testid="people-picker">
      {chosen.size > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[...chosen].map((id) => (
            <span key={id} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-lg bg-[#ECF3FF] text-[#3F8CFF] text-xs font-semibold">
              {byId.get(id)?.name || "Staff member"}
              <button type="button" onClick={() => toggle(id)} className="w-5 h-5 rounded flex items-center justify-center hover:bg-white/70" aria-label="Remove">
                <FiX />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className={`${inputCls} !pl-9 !py-1.5`} placeholder="Search staff by name or position" value={q} onChange={(e) => setQ(e.target.value)} data-testid="people-search" />
      </div>
      <ul className="max-h-48 overflow-y-auto divide-y divide-slate-50">
        {isLoading && <li className="px-2 py-2 text-xs text-slate-400">Loading staff…</li>}
        {!isLoading && matches.length === 0 && <li className="px-2 py-2 text-xs text-slate-400">Nobody matches</li>}
        {matches.map((s) => {
          const id = String(s._id);
          return (
            <li key={id}>
              <label className="flex items-center gap-2.5 px-2 py-1.5 cursor-pointer rounded-lg hover:bg-slate-50">
                <input type="checkbox" checked={chosen.has(id)} onChange={() => toggle(id)} />
                <span className="min-w-0">
                  <span className="block text-sm text-slate-800 truncate">{s.name}</span>
                  {s.position && <span className="block text-[11px] text-slate-400 truncate">{s.position}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PeoplePicker;
