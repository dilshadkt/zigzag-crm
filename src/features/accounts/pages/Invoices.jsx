import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiCopy, FiDownload, FiFileText, FiPlus, FiSearch, FiX } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useAccountClients, useClientLookup, useDuplicateInvoice, useInvoiceStats, useInvoices } from "../hooks/useAccounts";
import { INVOICE_STATUS, downloadCsv, fmtDate, fmtMoney, toInputDate } from "../utils/format";
import SearchableSelect from "../components/SearchableSelect";
import { DivisionBadge, DivisionFilter } from "../components/Division";
import { EmptyState, ErrorState, PageHeader, Pagination, SegmentedTabs, Spinner, StatCard, StatusBadge, Table, btnGhost, btnPrimary, inputCls } from "../components/ui";

const TABS = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
];

const Invoices = () => {
  const navigate = useNavigate();
  const { permissions, symbol } = useAccountsContext();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("search") || "");
  const [page, setPage] = useState(1);
  const tab = params.get("status") || "";
  const [division, setDivision] = useState("");
  // Filters: a party (a client with a project, or one without), a date range and an amount range
  const [party, setParty] = useState(params.get("project") ? `client:${params.get("project")}` : "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const { data: clientData } = useClientLookup();
  const { data: otherData } = useAccountClients();
  const partyOptions = [
    ...(clientData?.clients || []).map((c) => ({ value: `client:${c._id}`, label: c.name })),
    ...(otherData?.clients || []).map((c) => ({ value: `account:${c._id}`, label: c.name })),
  ].sort((a, b) => a.label.localeCompare(b.label));
  const [partyType, partyId] = party.split(":");
  const filtered = Boolean(party || from || to || minAmount || maxAmount);
  const clearFilters = () => {
    setParty("");
    setFrom("");
    setTo("");
    setMinAmount("");
    setMaxAmount("");
    if (params.get("project")) {
      const next = new URLSearchParams(params);
      next.delete("project");
      setParams(next, { replace: true });
    }
  };

  // Debounce typing so we do not query on every keystroke
  const [debounced, setDebounced] = useState(search);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, tab, party, division, from, to, minAmount, maxAmount]);

  const query = {
    page,
    limit: 20,
    search: debounced,
    ...(partyType === "client" ? { project: partyId } : partyType === "account" ? { accountClient: partyId } : {}),
    division,
    from,
    to,
    minAmount,
    maxAmount,
    ...(tab === "overdue" ? { overdue: "true" } : tab ? { status: tab } : {}),
  };
  const { data, isLoading, isError, error, refetch } = useInvoices(query);
  const { data: statsData } = useInvoiceStats({ division });
  const duplicate = useDuplicateInvoice();
  // The copy is a new draft; open it so it can be checked and sent
  const copy = (id) => duplicate.mutateAsync(id).then((r) => navigate(`/accounts/invoices/${r.invoice._id}`)).catch(() => {});
  const stats = statsData?.stats;
  const badRange = (from && to && from > to) || (minAmount !== "" && maxAmount !== "" && Number(minAmount) > Number(maxAmount));

  const exportCsv = () =>
    downloadCsv(`sales-bills-${toInputDate(new Date())}.csv`, [
      ["Invoice", "Date", "Due", "Party", "Department", "Status", "Amount", "Paid", "Balance"],
      ...(data?.invoices || []).map((r) => [r.number, toInputDate(r.issueDate), toInputDate(r.dueDate), r.client?.name || "", r.division === "academy" ? "Academy" : "Agency", r.isOverdue ? "overdue" : r.status, r.totals?.payable, r.amountPaid, r.status === "draft" ? 0 : r.balance]),
    ]);

  const setTab = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set("status", value);
    else next.delete("status");
    setParams(next, { replace: true });
  };

  return (
    <div>
      <PageHeader
        title="Invoices"
        subtitle="Bill clients, track what is owed and record payments."
        actions={
          <>
            <button className={btnGhost} onClick={exportCsv} disabled={!data?.invoices?.length}><FiDownload /> Export page</button>
            {permissions.invoicesCreate && (
              <button className={btnPrimary} onClick={() => navigate("/accounts/invoices/new")}>
                <FiPlus /> New invoice
              </button>
            )}
          </>
        }
      />

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <StatCard label="Outstanding" value={fmtMoney(stats.outstanding.amount, symbol)} sub={`${stats.outstanding.count} unpaid`} onClick={() => setTab("unpaid")} />
          <StatCard label="Overdue" value={fmtMoney(stats.overdue.amount, symbol)} sub={`${stats.overdue.count} late`} tone={stats.overdue.count ? "bad" : "default"} onClick={() => setTab("overdue")} />
          <StatCard label="Collected this month" value={fmtMoney(stats.collectedThisMonth, symbol)} tone="good" />
          <StatCard label="Drafts" value={fmtMoney(stats.draft.amount, symbol)} sub={`${stats.draft.count} not sent`} onClick={() => setTab("draft")} />
        </div>
      )}

      <div className="bg-white border border-slate-100 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs tabs={TABS} value={tab} onChange={setTab} />
            <DivisionFilter value={division} onChange={setDivision} />
          </div>
          <div className="relative w-full sm:w-64">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input className={`${inputCls} !pl-9`} placeholder="Search number or client" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 px-4 py-3 border-b border-slate-100" role="group" aria-label="Filters">
          <div className="w-52">
            <span className="block text-[11px] font-semibold text-slate-500 mb-1">Party</span>
            <SearchableSelect
              value={party}
              onChange={setParty}
              options={partyOptions}
              placeholder="All parties"
              searchPlaceholder="Search clients…"
              clearLabel="All parties"
              emptyText="No client found"
            />
          </div>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-500 mb-1">From date</span>
            <input type="date" className={`${inputCls} !w-40`} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-500 mb-1">To date</span>
            <input type="date" className={`${inputCls} !w-40`} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-500 mb-1">Amount from</span>
            <input type="number" min="0" step="any" className={`${inputCls} !w-32`} value={minAmount} placeholder="0" onChange={(e) => setMinAmount(e.target.value)} aria-label="Smallest amount" />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-500 mb-1">Amount to</span>
            <input type="number" min="0" step="any" className={`${inputCls} !w-32`} value={maxAmount} placeholder="Any" onChange={(e) => setMaxAmount(e.target.value)} aria-label="Largest amount" />
          </label>
          {filtered && (
            <button type="button" className={`${btnGhost} !h-10`} onClick={clearFilters}><FiX /> Clear filters</button>
          )}
          {badRange && <p className="text-xs text-red-600 pb-2" role="alert">The start is after the end.</p>}
        </div>
        {data?.summary && (
          <p className="px-4 py-2 text-xs text-slate-500 border-b border-slate-100" aria-live="polite">
            {data.total} bill{data.total === 1 ? "" : "s"}{filtered ? " match" : ""} · billed <b className="text-slate-700">{fmtMoney(data.summary.total, symbol)}</b> · received <b className="text-slate-700">{fmtMoney(data.summary.paid, symbol)}</b> · balance <b className="text-slate-700">{fmtMoney(data.summary.balance, symbol)}</b>
          </p>
        )}

        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <>
            <Table
              rows={data?.invoices || []}
              onRowClick={(row) => navigate(`/accounts/invoices/${row._id}`)}
              empty={
                <EmptyState
                  icon={FiFileText}
                  title={tab || search || filtered ? "No invoices match" : "No invoices yet"}
                  text={tab || search || filtered ? "Try a different filter." : "Create your first invoice to start tracking payments."}
                  action={!tab && !search && !filtered && permissions.invoicesCreate && <button className={btnPrimary} onClick={() => navigate("/accounts/invoices/new")}><FiPlus /> New invoice</button>}
                />
              }
              columns={[
                { key: "number", title: "Invoice", render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-800">{r.number}</p>
                    {r.title && <p className="text-xs text-slate-400 truncate max-w-[220px]">{r.title}</p>}
                  </div>
                ) },
                { key: "division", title: "Department", render: (r) => <DivisionBadge value={r.division} /> },
                { key: "client", title: "Party", render: (r) => <span className="text-slate-700">{r.client?.name}</span> },
                { key: "issueDate", title: "Date", render: (r) => <span className="text-slate-500">{fmtDate(r.issueDate)}</span> },
                { key: "dueDate", title: "Due", render: (r) => (
                  <span className={r.isOverdue ? "text-red-600 font-semibold" : "text-slate-500"}>
                    {fmtDate(r.dueDate)}
                    {r.isOverdue && <span className="block text-[11px] font-normal">{r.daysOverdue}d late</span>}
                  </span>
                ) },
                { key: "status", title: "Status", render: (r) => <StatusBadge status={r.isOverdue ? "overdue" : r.status} map={INVOICE_STATUS} /> },
                { key: "total", title: "Amount", align: "right", render: (r) => <span className="font-semibold">{fmtMoney(r.totals?.payable, r.currencySymbol)}</span> },
                { key: "balance", title: "Balance", align: "right", render: (r) => (
                  <span className={r.balance > 0 && r.status !== "draft" && r.status !== "void" ? "text-slate-800" : "text-slate-300"}>{fmtMoney(r.status === "draft" ? 0 : r.balance, r.currencySymbol)}</span>
                ) },
                ...(permissions.invoicesCreate ? [{ key: "act", title: "", align: "right", render: (r) => (
                  <button
                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 inline-flex items-center justify-center disabled:opacity-40"
                    title="Duplicate"
                    aria-label={`Duplicate ${r.number}`}
                    disabled={duplicate.isPending}
                    onClick={(e) => { e.stopPropagation(); copy(r._id); }}
                  >
                    <FiCopy className="w-3.5 h-3.5" />
                  </button>
                ) }] : []),
              ]}
            />
            <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
};

export default Invoices;
