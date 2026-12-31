import React, { useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { Card, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { dayKey, fmtDay, fmtMoney } from "../utils";
import { LOG_LABELS, SETTLEMENT_LABELS } from "./shared";

const STARTER = [
  { type: "earning", name: "Salary for days worked", amount: "", note: "" },
  { type: "earning", name: "Leave encashment", amount: "", note: "" },
];
const STEPS = { hr_approve: "Approve as HR", verify: "Mark checked by Accounts", approve: "Approve as management" };

/** Final settlement: the figures and who approved them. The money is paid through Accounts. */
const Settlement = ({ data, write }) => {
  const s = data.settlement;
  const [lines, setLines] = useState(null);
  const [payslips, setPayslips] = useState(s.payslips || []);
  const [payment, setPayment] = useState({ paymentRef: "", paidOn: dayKey(new Date()) });
  const [comment, setComment] = useState("");
  const editing = lines !== null;
  const edit = (i, key, value) => setLines(lines.map((l, n) => (n === i ? { ...l, [key]: value } : l)));
  const step = (action, extra) => write.mutate({ path: "/settlement/step", method: "post", body: { action, ...extra } });
  const ref = s.reference;

  return (
    <Card
      title="Final settlement"
      subtitle={s.number ? `${s.number} · ${SETTLEMENT_LABELS[s.status]}` : "Not started"}
      actions={
        s.can.edit &&
        !editing && (
          <button className={btnSmall} onClick={() => setLines(s.lines?.length ? s.lines : STARTER)}>
            {s.number ? "Edit lines" : "Start settlement"}
          </button>
        )
      }
    >
      {ref && (
        <div className="text-xs text-slate-500 mb-3 space-y-0.5">
          <p>Monthly gross: {ref.grossMonthly !== null ? fmtMoney(ref.grossMonthly) : "no salary set"}</p>
          {ref.advances.length > 0 && <p>Advances not yet recovered: {ref.advances.map((a) => `${fmtMoney(a.amount)} (${a.month})`).join(", ")}</p>}
          {ref.payslips.length > 0 && (
            <p>Recent payslips: {ref.payslips.map((p) => `${p.month} ${fmtMoney(p.payable)} ${p.status}${p.paid ? `, paid ${fmtMoney(p.paid)}` : ""}`).join(" · ")}</p>
          )}
          <p>Do not list again what a payslip already pays.</p>
        </div>
      )}

      {editing ? (
        <div className="space-y-2">
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[110px_1fr_110px_1fr_auto] gap-1.5">
              <select className={selectCls} value={l.type} onChange={(e) => edit(i, "type", e.target.value)} aria-label="Earning or deduction">
                <option value="earning">Earning</option>
                <option value="deduction">Deduction</option>
              </select>
              <input className={inputCls} placeholder="What" value={l.name} onChange={(e) => edit(i, "name", e.target.value)} />
              <input type="number" min="0" step="0.01" className={inputCls} placeholder="Amount" value={l.amount} onChange={(e) => edit(i, "amount", e.target.value)} />
              <input className={inputCls} placeholder={l.type === "deduction" ? "Why (required)" : "Note"} value={l.note} onChange={(e) => edit(i, "note", e.target.value)} />
              <button className={btnSmall} onClick={() => setLines(lines.filter((_, n) => n !== i))} aria-label="Remove line">
                <FiTrash2 />
              </button>
            </div>
          ))}
          <button className={btnSmall} onClick={() => setLines([...lines, { type: "earning", name: "", amount: "", note: "" }])}>
            <FiPlus /> Add line
          </button>
          {ref?.payslips.length > 0 && (
            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              <span className="font-semibold">Linked payslips:</span>
              {ref.payslips.map((p) => (
                <label key={p._id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={payslips.includes(p._id)}
                    onChange={(e) => setPayslips(e.target.checked ? [...payslips, p._id] : payslips.filter((x) => x !== p._id))}
                  />
                  {p.month}
                </label>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button
              className={btnPrimary}
              disabled={write.isPending}
              onClick={() =>
                write.mutate(
                  { path: "/settlement", body: { lines: lines.filter((l) => l.name && l.amount !== ""), payslips } },
                  { onSuccess: () => setLines(null) },
                )
              }
            >
              Save draft
            </button>
            <button className={btnGhost} onClick={() => setLines(null)}>
              Discard
            </button>
          </div>
        </div>
      ) : (
        s.lines && (
          <div className="text-sm">
            {s.lines.map((l, i) => (
              <div key={i} className="flex justify-between gap-3 py-1 border-b border-slate-50">
                <span className="text-slate-600">
                  {l.name}
                  {l.note && <span className="text-[11px] text-slate-400"> · {l.note}</span>}
                </span>
                <span className={l.type === "deduction" ? "text-red-600" : "text-slate-700"}>
                  {l.type === "deduction" ? "− " : ""}
                  {fmtMoney(l.amount)}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-2 font-bold text-slate-800">
              <span>Net payable</span>
              <span>{fmtMoney(s.totals.net)}</span>
            </div>
          </div>
        )
      )}

      {s.log?.length > 0 && (
        <p className="text-[11px] text-slate-400 mt-2">
          {s.log.map((x) => `${LOG_LABELS[x.action] || x.action} ${fmtDay(x.at)}${data.people[x.by] ? ` (${data.people[x.by]})` : ""}`).join(" → ")}
        </p>
      )}
      {s.status === "paid" && (
        <p className="text-xs text-slate-500 mt-2">
          Paid {fmtDay(s.paidOn)}
          {s.paymentRef ? ` · ref ${s.paymentRef}` : ""}
        </p>
      )}
      {s.response && (
        <p className={`text-xs mt-2 font-semibold ${s.response.kind === "dispute" ? "text-red-600" : "text-emerald-600"}`}>
          {s.response.kind === "dispute" ? "Disputed by employee" : "Received by employee"} on {fmtDay(s.response.at)}
          {s.response.comment ? `: ${s.response.comment}` : ""}
        </p>
      )}

      {!editing && (
        <div className="flex flex-wrap gap-2 mt-3">
          {Object.entries(STEPS).map(
            ([action, label]) =>
              s.can[action] && (
                <button key={action} className={btnPrimary} disabled={write.isPending} onClick={() => step(action)}>
                  {label}
                </button>
              ),
          )}
          {s.can.pay && (
            <>
              <input className={`${inputCls} !w-52`} placeholder="Payment reference" value={payment.paymentRef} onChange={(e) => setPayment({ ...payment, paymentRef: e.target.value })} />
              <input type="date" className={`${inputCls} !w-auto`} value={payment.paidOn} onChange={(e) => setPayment({ ...payment, paidOn: e.target.value })} aria-label="Paid on" />
              <button className={btnPrimary} disabled={!payment.paymentRef.trim() || write.isPending} onClick={() => step("pay", payment)}>
                Mark paid
              </button>
            </>
          )}
          {s.can.reopen && (
            <button className={btnGhost} onClick={() => step("reopen")}>
              Reopen draft
            </button>
          )}
        </div>
      )}

      {s.can.respond && (
        <div className="flex flex-wrap gap-2 mt-3">
          <input className={`${inputCls} !w-72`} placeholder="Comment (needed to dispute)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <button className={btnPrimary} onClick={() => write.mutate({ path: "/settlement/respond", method: "post", body: { kind: "received", comment } })}>
            {s.status === "paid" ? "I received it" : "I agree"}
          </button>
          <button className={btnGhost} disabled={!comment.trim()} onClick={() => write.mutate({ path: "/settlement/respond", method: "post", body: { kind: "dispute", comment } })}>
            Dispute
          </button>
        </div>
      )}
    </Card>
  );
};

export default Settlement;
