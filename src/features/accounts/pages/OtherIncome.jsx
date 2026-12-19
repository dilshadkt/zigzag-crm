import React, { useEffect, useMemo, useState } from "react";
import { FiDownload, FiEdit2, FiPlus, FiSearch, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useDeleteOtherIncome, useOtherIncome } from "../hooks/useAccounts";
import { downloadCsv, fmtDate, fmtMoney, methodLabel, rangePresets, toInputDate } from "../utils/format";
import { ConfirmModal, DateRangeFilter, EmptyState, ErrorState, PageHeader, Spinner, StatCard, Table, btnGhost, btnPrimary, inputCls, selectCls } from "../components/ui";
import { DivisionBadge, DivisionFilter } from "../components/Division";
import OtherIncomeDrawer from "../components/OtherIncomeDrawer";

/**
 * Money earned that is not a sale: interest, commission, rent received and the like.
 * It counts as income in profit on the day it is received, and shows in the cash and
 * bank books by method.
 */
const OtherIncome = () => {
  const { permissions, settings, symbol } = useAccountsContext();
  const { otherIncomeCreate, otherIncomeEdit, otherIncomeDelete } = permissions;
  const presets = useMemo(() => rangePresets(settings?.financialYearStartMonth || 4), [settings]);
  const fy = presets.find((p) => p.key === "fy") || presets[0];
  const [range, setRange] = useState({ from: fy.from, to: fy.to });
  const [category, setCategory] = useState("");
  const [division, setDivision] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [drawer, setDrawer] = useState({ open: false, entry: null });
  const [toDelete, setToDelete] = useState(null);
  const remove = useDeleteOtherIncome();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isError, error, refetch } = useOtherIncome({ ...range, category, division, search: debounced });
  const categories = useMemo(() => data?.categories || [], [data]);

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const entries = data.entries;
  const filtered = Boolean(category || debounced);

  const exportCsv = () =>
    downloadCsv(`other-income-${range.from}-to-${range.to}.csv`, [
      ["Date", "Category", "Description", "Received from", "Department", "Method", "Reference", "Notes", "Amount"],
      ...entries.map((e) => [toInputDate(e.date), e.category, e.description, e.source || "", e.division, methodLabel(e.method), e.reference || "", e.notes || "", e.amount]),
    ]);

  return (
    <div>
      <PageHeader
        title="Other Income"
        subtitle={`${entries.length} entr${entries.length === 1 ? "y" : "ies"} · ${fmtMoney(data.total, symbol)} in this period`}
        actions={
          <>
            <button className={btnGhost} onClick={exportCsv} disabled={!entries.length}><FiDownload /> Export CSV</button>
            {otherIncomeCreate && <button className={btnPrimary} onClick={() => setDrawer({ open: true, entry: null })}><FiPlus /> Add income</button>}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <DateRangeFilter value={range} onChange={setRange} fyStartMonth={settings?.financialYearStartMonth} />
        <DivisionFilter value={division} onChange={setDivision} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-2">
        <StatCard label="Other income" value={fmtMoney(data.total, symbol)} tone="good" sub={filtered ? "matching the filters" : "received in this period"} />
        {data.byCategory.slice(0, 3).map((c) => (
          <StatCard key={c.category} label={c.category} value={fmtMoney(c.total, symbol)} sub={`${c.count} entr${c.count === 1 ? "y" : "ies"}`} onClick={() => setCategory(category === c.category ? "" : c.category)} />
        ))}
      </div>
      <p className="text-xs text-slate-500 mb-4">Counted as income in profit on the date received, and in the cash and bank books by method. It is not a sale, so it stays out of sales figures and client reports.</p>

      <div className="bg-white border border-slate-100 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
          <div className="relative w-full sm:w-64">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input className={`${inputCls} !pl-9`} placeholder="Search description, source, notes" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className={`${selectCls} !w-auto`} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <Table
          rows={entries}
          empty={
            <EmptyState
              title={filtered ? "No entries match" : "No other income in this period"}
              text={filtered ? undefined : otherIncomeCreate ? "Record interest, commission, rent received and other money earned that is not a sale." : undefined}
            />
          }
          columns={[
            { key: "date", title: "Date", render: (e) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(e.date)}</span> },
            { key: "category", title: "Category", render: (e) => <span className="inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">{e.category}</span> },
            { key: "description", title: "Description", render: (e) => (
              <div>
                <p className="font-semibold text-slate-800">{e.description}</p>
                {e.source && <p className="text-xs text-slate-400">from {e.source}</p>}
              </div>
            ) },
            { key: "division", title: "Department", render: (e) => <DivisionBadge value={e.division} /> },
            { key: "method", title: "Method", render: (e) => <span className="inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{methodLabel(e.method)}</span> },
            { key: "details", title: "Details", render: (e) => <span className="text-xs text-slate-500">{[e.reference, e.notes].filter(Boolean).join(" · ")}</span> },
            { key: "amount", title: "Amount", align: "right", render: (e) => <span className="font-semibold whitespace-nowrap text-emerald-600">+{fmtMoney(e.amount, symbol)}</span> },
            ...(otherIncomeEdit || otherIncomeDelete ? [{ key: "act", title: "", align: "right", render: (e) => (
              <div className="flex items-center justify-end gap-1">
                {otherIncomeEdit && <button className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center" aria-label={`Edit ${e.description}`} onClick={() => setDrawer({ open: true, entry: e })}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                {otherIncomeDelete && <button className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center" aria-label={`Delete ${e.description}`} onClick={() => setToDelete(e)}><FiTrash2 className="w-3.5 h-3.5" /></button>}
              </div>
            ) }] : []),
          ]}
        />
      </div>

      <OtherIncomeDrawer isOpen={drawer.open} entry={drawer.entry} categories={categories} onClose={() => setDrawer((d) => ({ ...d, open: false }))} />
      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this income?"
        message={toDelete ? `${toDelete.description} (${fmtMoney(toDelete.amount, symbol)}, ${fmtDate(toDelete.date)}) will be removed. Profit and the cash or bank book change with it.` : ""}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutateAsync(toDelete._id).then(() => setToDelete(null)).catch(() => setToDelete(null))}
      />
    </div>
  );
};

export default OtherIncome;
