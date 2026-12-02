import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FiAlignLeft, FiBookmark, FiPlus, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useItems } from "../hooks/useAccounts";
import { ItemDrawer } from "../pages/Items";
import { UNITS, blankItem, fmtMoney, round2 } from "../utils/format";
import { btnSmall, inputCls } from "./ui";
import ItemPicker from "./ItemPicker";

const lineAmount = (i) => {
  const gross = (Number(i.quantity) || 0) * (Number(i.rate) || 0);
  return round2(gross - (gross * (Number(i.discountPercent) || 0)) / 100);
};

const small = "block text-[10px] font-semibold text-slate-500 mb-0.5";

const LineItemsEditor = ({ items, onChange, taxRates = [0, 5, 12, 18, 28], showTax = true, allowOptional = false, symbol = "₹", defaultTaxRate = 18 }) => {
  // Lines whose HSN and details row has been opened
  const [opened, setOpened] = useState({});
  const { permissions } = useAccountsContext();
  const { data: saved } = useItems({ type: "sale" });
  // A line can be saved to the item list once it has a name the list does not have yet
  const canSave = Boolean(permissions.manageInvoices || permissions.manageProposals);
  const known = new Set((saved?.items || []).map((i) => i.name.trim().toLowerCase()));
  const [newItem, setNewItem] = useState(null);
  const saveAsItem = (line) =>
    setNewItem({ name: line.description.trim(), description: line.details || "", hsnSac: line.hsnSac || "", unit: line.unit || "", rate: line.rate || "", taxRate: Number(line.taxRate) || 0 });
  const update = (index, patch) => onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const remove = (index) => onChange(items.filter((_, i) => i !== index));

  // A saved sale item fills the first empty line, or starts a new one
  const addSaved = (saved) => {
    const line = {
      description: saved.name,
      details: saved.description || "",
      hsnSac: saved.hsnSac || "",
      unit: saved.unit || "",
      rate: saved.rate || "",
      taxRate: saved.taxRate ?? defaultTaxRate,
    };
    const empty = items.findIndex((i) => !i.description && !Number(i.rate));
    if (empty >= 0) update(empty, line);
    else onChange([...items, { ...blankItem(defaultTaxRate), ...line }]);
  };

  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const more = allowOptional || opened[index] || item.details || item.hsnSac;
        return (
          <div key={item._id || index} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/50">
            {/* One row per line on wider screens */}
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className={`col-span-12 ${showTax ? "md:col-span-4" : "md:col-span-5"}`}>
                <label className={small}>Item or service</label>
                <input className={inputCls} placeholder="e.g. Social media management" value={item.description} onChange={(e) => update(index, { description: e.target.value })} aria-label="Description" />
              </div>
              <div className="col-span-4 md:col-span-1">
                <label className={small}>Qty</label>
                <input type="number" min="0" step="any" className={`${inputCls} !px-2`} value={item.quantity} onChange={(e) => update(index, { quantity: e.target.value })} aria-label="Quantity" />
              </div>
              <div className="col-span-4 md:col-span-1">
                <label className={small}>Unit</label>
                <select className={`${inputCls} !px-1`} value={item.unit} onChange={(e) => update(index, { unit: e.target.value })} aria-label="Unit">
                  {UNITS.map((u) => (
                    <option key={u} value={u}>{u || "—"}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-4 md:col-span-2">
                <label className={small}>Rate</label>
                <input type="number" min="0" step="any" className={`${inputCls} !px-2`} value={item.rate} placeholder="0.00" onChange={(e) => update(index, { rate: e.target.value })} aria-label="Rate" />
              </div>
              <div className="col-span-4 md:col-span-1">
                <label className={small}>Disc. %</label>
                <input type="number" min="0" max="100" step="any" className={`${inputCls} !px-2`} value={item.discountPercent} onChange={(e) => update(index, { discountPercent: e.target.value })} aria-label="Discount percent" />
              </div>
              {showTax && (
                <div className="col-span-4 md:col-span-1">
                  <label className={small}>Tax %</label>
                  <select className={`${inputCls} !px-1`} value={item.taxRate} onChange={(e) => update(index, { taxRate: Number(e.target.value) })} aria-label="Tax percent">
                    {[...new Set([...taxRates, Number(item.taxRate)])].sort((a, b) => a - b).map((r) => (
                      <option key={r} value={r}>{r}%</option>
                    ))}
                  </select>
                </div>
              )}
              <div className={`${showTax ? "col-span-4" : "col-span-8"} md:col-span-2 flex items-center justify-end gap-1 h-10`}>
                <span className="text-sm font-bold text-slate-800 tabular-nums truncate mr-auto md:mr-0">{fmtMoney(lineAmount(item), symbol)}</span>
                {canSave && item.description.trim() && !known.has(item.description.trim().toLowerCase()) && (
                  <button type="button" onClick={() => saveAsItem(item)} className="w-7 h-7 shrink-0 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center" title="Save this line to the item list" aria-label={`Save ${item.description.trim()} as a sales item`}>
                    <FiBookmark className="w-4 h-4" />
                  </button>
                )}
                {!more && (
                  <button type="button" onClick={() => setOpened((o) => ({ ...o, [index]: true }))} className="w-7 h-7 shrink-0 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center" title="HSN code and details" aria-label="Add HSN code and details">
                    <FiAlignLeft className="w-4 h-4" />
                  </button>
                )}
                <button type="button" onClick={() => remove(index)} disabled={items.length === 1} className="w-7 h-7 shrink-0 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 disabled:opacity-30 flex items-center justify-center" aria-label="Remove item">
                  <FiTrash2 className="w-4 h-4" />
                </button>
              </div>
              {more && (
                <>
                  <div className="col-span-4 md:col-span-2">
                    <input className={`${inputCls} !text-xs`} placeholder="HSN / SAC" value={item.hsnSac} onChange={(e) => update(index, { hsnSac: e.target.value })} aria-label="HSN or SAC code" />
                  </div>
                  <div className={`col-span-8 ${allowOptional ? "md:col-span-8" : "md:col-span-10"}`}>
                    <input className={`${inputCls} !text-xs`} placeholder="Details shown under the item (optional)" value={item.details} onChange={(e) => update(index, { details: e.target.value })} aria-label="Details" />
                  </div>
                  {allowOptional && (
                    <label className="col-span-12 md:col-span-2 flex items-center gap-2 h-10 text-xs text-slate-600 cursor-pointer">
                      <input type="checkbox" checked={item.optional} onChange={(e) => update(index, { optional: e.target.checked })} />
                      Optional
                    </label>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btnSmall} onClick={() => onChange([...items, blankItem(defaultTaxRate)])}>
          <FiPlus /> Add item
        </button>
        <div className="w-full sm:w-72">
          <ItemPicker type="sale" onPick={addSaved} placeholder="Add from the item list" />
        </div>
        {canSave && (
          <Link to="/accounts/items" target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#3F8CFF] hover:underline">Open the item list</Link>
        )}
      </div>
      <ItemDrawer isOpen={!!newItem} type="sale" initial={newItem} onClose={() => setNewItem(null)} />
    </div>
  );
};

export default LineItemsEditor;
