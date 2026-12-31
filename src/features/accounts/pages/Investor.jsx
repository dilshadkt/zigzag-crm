import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiArrowDownLeft, FiArrowUpRight, FiDownload, FiEdit2, FiTrash2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useDeletePayment, useInvestor } from "../hooks/useAccounts";
import { DivisionBadge } from "../components/Division";
import InvestorDrawer from "../components/InvestorDrawer";
import { PaymentDrawer } from "./Payments";
import { BillsChip } from "../components/Bills";
import { downloadCsv, fmtDate, fmtMoney, methodLabel, returnKindLabel, toInputDate } from "../utils/format";
import { ConfirmModal, EmptyState, ErrorState, PageHeader, Spinner, StatCard, Table, btnGhost, btnPrimary } from "../components/ui";

const kindText = (p) => (p.direction === "in" ? "Investment" : `Return: ${returnKindLabel(p.returnKind)}`);

const InvestorDetail = ({ investorId }) => {
  const navigate = useNavigate();
  const { permissions, symbol } = useAccountsContext();
  const { data, isLoading, isError, error, refetch } = useInvestor(investorId);
  const removePayment = useDeletePayment();
  const [recording, setRecording] = useState(null); // "in" | "out"
  const [editing, setEditing] = useState(null);
  const [editingInvestor, setEditingInvestor] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const { paymentsCreate: canRecord, paymentsEdit, paymentsDelete } = permissions;

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const { investor, payments } = data;

  const exportCsv = () =>
    downloadCsv(`investor-${investor.name.replace(/[^\w-]+/g, "-")}.csv`, [
      ["Date", "Type", "Method", "Reference", "Notes", "Money in", "Money out"],
      ...payments.map((p) => [toInputDate(p.date), kindText(p), methodLabel(p.method), p.reference || "", p.notes || "", p.direction === "in" ? p.amount : "", p.direction === "out" ? p.amount : ""]),
    ]);

  return (
    <div>
      <PageHeader
        title={investor.name}
        subtitle={[investor.phone, investor.email].filter(Boolean).join(" · ")}
        onBack={() => navigate("/accounts/parties?type=investor")}
        actions={
          <>
            <button className={btnGhost} onClick={exportCsv} disabled={!payments.length}><FiDownload /> Export CSV</button>
            {permissions.vendorsEdit && <button className={btnGhost} onClick={() => setEditingInvestor(true)}><FiEdit2 /> Edit</button>}
            {canRecord && <button className={btnGhost} onClick={() => setRecording("out")}><FiArrowUpRight /> Record return</button>}
            {canRecord && <button className={btnPrimary} onClick={() => setRecording("in")}><FiArrowDownLeft /> Record investment</button>}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Invested" value={fmtMoney(investor.invested, symbol)} sub="put into the company" />
        <StatCard label="Returned" value={fmtMoney(investor.returned, symbol)} sub={investor.earnings ? `${fmtMoney(investor.earnings, symbol)} profit, interest and other` : "paid back to them"} />
        <StatCard label="Capital returned" value={fmtMoney(investor.capitalBack, symbol)} sub="of what they put in" />
        <StatCard label="Still invested" value={fmtMoney(investor.outstanding, symbol)} tone={investor.outstanding ? "warn" : "default"} sub="capital not yet returned" />
      </div>
      <p className="text-xs text-slate-500 mb-4">Investments and returns are not income or expenses, so they stay out of profit. They do show in the cash and bank reports.</p>

      {investor.notes && <p className="mb-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 whitespace-pre-wrap">{investor.notes}</p>}

      <div className="bg-white border border-slate-100 rounded-2xl">
        <h3 className="px-4 pt-4 pb-2 text-sm font-bold text-slate-800">Investments and returns</h3>
        <Table
          rows={payments}
          empty={<EmptyState title="Nothing recorded yet" text={canRecord ? "Record the money they put in, then the returns you pay them." : undefined} />}
          columns={[
            { key: "date", title: "Date", render: (p) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(p.date)}</span> },
            { key: "type", title: "Type", render: (p) => (
              <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full ${p.direction === "in" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {p.direction === "in" ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                {kindText(p)}
              </span>
            ) },
            { key: "division", title: "Department", render: (p) => <DivisionBadge value={p.division} split={p.split} /> },
            { key: "method", title: "Method", render: (p) => <span className="inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{methodLabel(p.method)}</span> },
            { key: "details", title: "Details", render: (p) => <div className="text-xs text-slate-500">{[p.reference, p.receiptNumber, p.notes].filter(Boolean).join(" · ")}<BillsChip files={p.attachments} /></div> },
            { key: "amount", title: "Amount", align: "right", render: (p) => (
              <span className={`font-semibold whitespace-nowrap ${p.direction === "in" ? "text-emerald-600" : "text-amber-600"}`}>{p.direction === "in" ? "+" : "−"}{fmtMoney(p.amount, symbol)}</span>
            ) },
            ...(paymentsEdit || paymentsDelete ? [{ key: "act", title: "", align: "right", render: (p) => (
              <div className="flex items-center justify-end gap-1">
                {paymentsEdit && <button className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#3F8CFF] hover:bg-blue-50 flex items-center justify-center" aria-label={`Edit ${kindText(p)} of ${fmtMoney(p.amount, symbol)}`} onClick={() => setEditing({ ...p, source: "ledger" })}><FiEdit2 className="w-3.5 h-3.5" /></button>}
                {paymentsDelete && <button className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center" aria-label="Delete" onClick={() => setToDelete(p)}><FiTrash2 className="w-3.5 h-3.5" /></button>}
              </div>
            ) }] : []),
          ]}
        />
      </div>

      <PaymentDrawer isOpen={!!recording} direction={recording || "in"} investor={investor} onClose={() => setRecording(null)} />
      <PaymentDrawer isOpen={!!editing} payment={editing} onClose={() => setEditing(null)} />
      <InvestorDrawer isOpen={editingInvestor} investor={investor} onClose={() => setEditingInvestor(false)} />
      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title={`Delete this ${toDelete?.direction === "in" ? "investment" : "return"}?`}
        message={toDelete ? `${fmtMoney(toDelete.amount, symbol)} on ${fmtDate(toDelete.date)} will be removed.` : ""}
        confirmLabel="Delete"
        danger
        busy={removePayment.isPending}
        onConfirm={() => removePayment.mutateAsync(toDelete._id).then(() => setToDelete(null)).catch(() => setToDelete(null))}
      />
    </div>
  );
};

const Investor = () => {
  const { investorId } = useParams();
  return <InvestorDetail key={investorId} investorId={investorId} />;
};

export default Investor;
