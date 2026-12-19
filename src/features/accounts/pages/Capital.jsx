import React, { useEffect, useMemo, useState } from "react";
import { FiArrowDownLeft, FiArrowUpRight, FiDownload, FiEdit2, FiPlus, FiSearch, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useCapital, useDeleteCapital } from "../hooks/useAccounts";
import { CAPITAL_TYPES, capitalTypeLabel, downloadCsv, fmtDate, fmtMoney, methodLabel, toInputDate } from "../utils/format";
import { ConfirmModal, EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner, StatCard, Table, btnGhost, btnPrimary, inputCls, selectCls } from "../components/ui";
import { DivisionBadge } from "../components/Division";
import CapitalDrawer from "../components/CapitalDrawer";

const moneyIn = (type) => CAPITAL_TYPES.find((t) => t.value === type)?.direction === "in";

/**
 * The owner's own money in the business: capital put in, drawings, and capital
 * taken back. Not income or an expense, so none of it reaches profit; it does show
 * in the cash and bank books.
 */
const Capital = () => {
  const { permissions, symbol } = useAccountsContext();
  const { capitalCreate, capitalEdit, capitalDelete } = permissions;
  const [owner, setOwner] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [drawer, setDrawer] = useState({ open: false, entry: null, type: "introduced" });
  const [toDelete, setToDelete] = useState(null);
  const remove = useDeleteCapital();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isError, error, refetch } = useCapital({ owner, type, search: debounced });
  const owners = useMemo(() => data?.owners || [], [data]);
  const names = useMemo(() => owners.map((o) => o.owner), [owners]);
  // The position of everyone together, as of today
  const all = useMemo(
    () => owners.reduce((sum, o) => ({ introduced: sum.introduced + o.introduced, drawings: sum.drawings + o.drawings, withdrawn: sum.withdrawn + o.withdrawn, net: sum.net + o.net }), { introduced: 0, drawings: 0, withdrawn: 0, net: 0 }),
    [owners]
  );

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const entries = data.entries;
  const filtered = Boolean(owner || type || debounced);

  const exportCsv = () =>
    downloadCsv("owners-capital.csv", [
      ["Date", "Owner", "Type", "Department", "Method", "Reference", "Notes", "Money in", "Money out"],
      ...entries.map((e) => [toInputDate(e.date), e.owner, capitalTypeLabel(e.type), e.division, methodLabel(e.method), e.reference || "", e.notes || "", moneyIn(e.type) ? e.amount : "", moneyIn(e.type) ? "" : e.amount]),
    ]);

  const open = (kind) => setDrawer({ open: true, entry: null, type: kind });

  return (
    <div>
      <PageHeader
        title="Owner's Capital"
        subtitle={`${owners.length} owner${owners.length === 1 ? "" : "s"} · ${fmtMoney(all.net, symbol)} capital in the business`}
        actions={
          <>
            <button className={btnGhost} onClick={exportCsv} disabled={!entries.length}><FiDownload /> Export CSV</button>
            {capitalCreate && <button className={btnGhost} onClick={() => open("drawings")}><FiArrowUpRight /> Record drawings</button>}
            {capitalCreate && <button className={btnPrimary} onClick={() => open("introduced")}><FiPlus /> Add capital</button>}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-2">
        <StatCard label="Capital introduced" value={fmtMoney(all.introduced, symbol)} sub="put in by the owners" />
        <StatCard label="Drawings" value={fmtMoney(all.drawings, symbol)} sub="taken for personal use" />
        <StatCard label="Capital withdrawn" value={fmtMoney(all.withdrawn, symbol)} sub="taken back" />
        <StatCard label="Net capital" value={fmtMoney(all.net, symbol)} tone={all.net < 0 ? "warn" : "default"} sub="introduced less drawings and withdrawn" />
      </div>
      <p className="text-xs text-slate-500 mb-4">Capital is not income and drawings are not an expense, so neither reaches profit. Both show in the cash and bank reports, by the method used.</p>

      {owners.length > 1 && (
        <div className="bg-white border border-slate-100 rounded-2xl mb-4">
          <h3 className="px-4 pt-4 pb-2 text-sm font-bold text-slate-800">By owner</h3>
          <Table
            rows={owners}
            rowKey={(o) => o.owner}
            onRowClick={(o) => setOwner(owner === o.owner ? "" : o.owner)}
            rowClassName={(o) => (owner === o.owner ? "bg-blue-50/60" : "")}
            columns={[
              { key: "owner", title: "Owner", render: (o) => <span className="font-semibold text-slate-800">{o.owner}</span> },
              { key: "introduced", title: "Introduced", align: "right", render: (o) => fmtMoney(o.introduced, symbol) },
              { key: "drawings", title: "Drawings", align: "right", render: (o) => (o.drawings ? fmtMoney(o.drawings, symbol) : "—") },
              { key: "withdrawn", title: "Withdrawn", align: "right", render: (o) => (o.withdrawn ? fmtMoney(o.withdrawn, symbol) : "—") },
              { key: "net", title: "Net capital", align: "right", render: (o) => <span className={`font-semibold ${o.net < 0 ? "text-amber-600" : ""}`}>{fmtMoney(o.net, symbol)}</span> },
            ]}
          />
        </div>
      )}

      <div className="bg-white border border-slate-100 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
          <div className="relative w-full sm:w-64">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input className={`${inputCls} !pl-9`} placeholder="Search owner, reference, notes" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {owners.length > 1 && (
            <select className={`${selectCls} !w-auto`} value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Owner">
              <option value="">All owners</option>
              {names.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}
          <SegmentedTabs
            value={type}
            onChange={setType}
            tabs={[{ value: "", label: "All" }, ...CAPITAL_TYPES.map((t) => ({ value: t.value, label: t.label }))]}
          />
        </div>
        {filtered && entries.length > 0 && (
          <p className="px-4 py-2 text-xs text-slate-500 border-b border-slate-100">
            Shown: {fmtMoney(data.totals.introduced, symbol)} introduced · {fmtMoney(data.totals.drawings + data.totals.withdrawn, symbol)} taken out
          </p>
        )}
        <Table
          rows={entries}
          empty={
            <EmptyState
              title={filtered ? "No entries match" : "No capital recorded yet"}
              text={filtered ? undefined : capitalCreate ? "Add the capital the owner has put into the business, then record drawings as they are taken." : undefined}
            />
          }
          columns={[
            { key: "date", title: "Date", render: (e) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(e.date)}</span> },
            { key: "owner", title: "Owner", render: (e) => <span className="font-semibold text-slate-800">{e.owner}</span> },
            { key: "type", title: "Type", render: (e) => (
              <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full ${moneyIn(e.type) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {moneyIn(e.type) ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                {capitalTypeLabel(e.type)}
              </span>
            ) },
            { key: "division", title: "Department", render: (e) => <DivisionBadge value={e.division} /> },
            { key: "method", title: "Method", render: (e) => <span className="inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{methodLabel(e.method)}</span> },
            { key: "details", title: "Details", render: (e) => <span className="text-xs text-slate-500">{[e.reference, e.notes].filter(Boolean).join(" · ")}</span> },
            { key: "amount", title: "Amount", align: "right", render: (e) => (
              <span className={`font-semibold whitespace-nowrap ${moneyIn(e.type) ? "text-emerald-600" : "text-amber-600"}`}>{moneyIn(e.type) ? "+" : "−"}{fmtMoney(e.amount, symbol)}</span>
            ) },
            ...(capitalEdit || capitalDelete ? [{ key: "act", title: "", align: "right", render: (e) => (
              <div className="flex items-center justify-end gap-1">
                {capitalEdit && <button className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center" aria-label={`Edit ${capitalTypeLabel(e.type)} of ${fmtMoney(e.amount, symbol)}`} onClick={() => setDrawer({ open: true, entry: e, type: e.type })}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                {capitalDelete && <button className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center" aria-label="Delete entry" onClick={() => setToDelete(e)}><FiTrash2 className="w-3.5 h-3.5" /></button>}
              </div>
            ) }] : []),
          ]}
        />
      </div>

      <CapitalDrawer
        isOpen={drawer.open}
        entry={drawer.entry}
        type={drawer.type}
        owner={owner}
        owners={names}
        onClose={() => setDrawer((d) => ({ ...d, open: false }))}
      />
      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this entry?"
        message={toDelete ? `${capitalTypeLabel(toDelete.type)} of ${fmtMoney(toDelete.amount, symbol)} by ${toDelete.owner} on ${fmtDate(toDelete.date)} will be removed, and the cash or bank book changes with it.` : ""}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutateAsync(toDelete._id).then(() => setToDelete(null)).catch(() => setToDelete(null))}
      />
    </div>
  );
};

export default Capital;
