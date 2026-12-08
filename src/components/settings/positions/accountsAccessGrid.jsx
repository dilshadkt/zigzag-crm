import React from "react";
import { FiAlertCircle, FiCheck, FiShield } from "react-icons/fi";
import {
  ACCOUNTS_PRESETS,
  ACCOUNTS_TABS,
  ACTIONS,
  GRANULAR_KEYS,
  presetGrid,
  toggleAccounts,
} from "../../../features/accounts/permissions";

const Notice = ({ tone = "amber", icon: Icon = FiAlertCircle, children }) => (
  <div
    className={`flex items-start gap-2 p-3 rounded-xl border text-[11px] ${tone === "red" ? "bg-red-50 border-red-100 text-red-700" : "bg-amber-50 border-amber-100 text-amber-800"}`}
  >
    <Icon className="w-4 h-4 shrink-0 mt-0.5" />
    <span>{children}</span>
  </div>
);

/** One row per Accounts tab, one box per thing the role may do on it. */
const AccountsAccessGrid = ({ grid, hasAccess, onChange, onPreset }) => {
  const enabled = GRANULAR_KEYS.filter((key) => grid[key]).length;
  const matches = (preset) => {
    const wanted = presetGrid(preset);
    return GRANULAR_KEYS.every((key) => wanted[key] === grid[key]);
  };
  const setAll = (value) => onChange(Object.fromEntries(GRANULAR_KEYS.map((key) => [key, value])));

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm shadow-gray-200/40">
        <h4 className="text-[13px] font-bold text-gray-700 tracking-tight mb-1">Quick access levels</h4>
        <p className="text-[11px] text-gray-500 mb-3">
          Pick a starting point, then fine-tune the grid below. Choosing one also turns Accounts access on.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ACCOUNTS_PRESETS.map((preset) => {
            const active = hasAccess && matches(preset);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onPreset(preset)}
                aria-pressed={active}
                className={`text-left p-3 rounded-xl border transition-all ${active ? "border-blue-300 bg-blue-50/50" : "border-gray-100 hover:border-gray-200 hover:bg-gray-50/50"}`}
              >
                <span className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-gray-800">{preset.label}</span>
                  {active && <FiCheck className="w-3.5 h-3.5 text-blue-500" />}
                </span>
                <span className="block text-[11px] text-gray-500 mt-0.5 leading-snug">{preset.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!hasAccess && enabled > 0 && (
        <Notice>
          Accounts access is switched off, so this role will not see the Accounts page. Turn on &quot;Can open this page&quot; above.
        </Notice>
      )}
      {hasAccess && enabled === 0 && (
        <Notice>
          Accounts access is on but nothing is ticked, so people in this role would only see an error. Tick at least one tab.
        </Notice>
      )}
      {grid.payrollView && (
        <Notice tone="red" icon={FiShield}>
          <b>Payroll</b> lets this role see every employee&apos;s salary and bank details. Give it only to people who should see all pay.
        </Notice>
      )}

      <div className={`transition-opacity ${hasAccess ? "" : "opacity-40 pointer-events-none"}`}>
        <div className="flex items-center justify-between mb-2 mt-2">
          <h4 className="text-[13px] font-bold text-gray-700 tracking-tight">Tabs and actions</h4>
          <div className="flex gap-2">
            <button type="button" onClick={() => setAll(true)} className="px-2.5 py-1 text-[10px] font-bold text-blue-500 hover:text-blue-600 uppercase tracking-tight">
              Authorize All
            </button>
            <button type="button" onClick={() => setAll(false)} className="px-2.5 py-1 text-[10px] font-bold text-gray-400 hover:text-gray-500 uppercase tracking-tight">
              Reset
            </button>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] font-bold uppercase text-gray-400">
                <th scope="col" className="sticky top-0 z-10 bg-white px-4 py-2.5">Tab</th>
                {ACTIONS.map((action) => (
                  <th key={action.key} scope="col" className="sticky top-0 z-10 bg-white px-2 py-2.5 w-14 text-center">{action.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {ACCOUNTS_TABS.map((tab) => (
                <tr key={tab.id} className="hover:bg-gray-50/50">
                  <th scope="row" className="px-4 py-2.5 font-normal">
                    <span className="block text-[12px] font-bold text-gray-800">{tab.label}</span>
                    <span className="block text-[11px] text-gray-400 leading-snug">{tab.note}</span>
                  </th>
                  {ACTIONS.map((action) => (
                    <td key={action.key} className="px-2 py-2.5 text-center">
                      {tab.actions.includes(action.key) ? (
                        <input
                          type="checkbox"
                          checked={grid[tab.id + action.key]}
                          onChange={() => onChange(toggleAccounts(grid, tab, action.key))}
                          aria-label={`${tab.label}: ${action.label}`}
                          className="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500/20 cursor-pointer"
                        />
                      ) : (
                        <span className="text-gray-200" aria-hidden="true">–</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AccountsAccessGrid;
