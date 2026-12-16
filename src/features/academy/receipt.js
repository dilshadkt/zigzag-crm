import { PAYMENT_MODE_LABELS, fmtDay, fmtMoney } from "./utils";

const escape = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const receiptNumber = (payment) => `RCPT-${String(payment._id).slice(-6).toUpperCase()}`;

/**
 * The fee account as it stood right after this payment: everything paid up
 * to and including it (by date, then by when it was entered), and what was
 * left. Payments recorded later don't change an old receipt.
 */
export const receiptFigures = (enrollment, payment) => {
  const order = (p) => [new Date(p.date).getTime(), new Date(p.createdAt || 0).getTime()];
  const sorted = [...(enrollment.payments || [])].sort((a, b) => {
    const [ad, ac] = order(a);
    const [bd, bc] = order(b);
    return ad - bd || ac - bc;
  });
  const upto = sorted.slice(0, sorted.findIndex((p) => p._id === payment._id) + 1);
  const paid = Math.round(upto.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100) / 100;
  const fee = enrollment.fee || {};
  return {
    courseFee: fee.total || 0,
    discount: fee.discount || 0,
    admission: fee.admission || 0,
    admissionExcluded: Boolean(fee.admissionExcluded) && !(fee.admission > 0),
    net: fee.net || 0,
    paid,
    balance: Math.max(0, Math.round(((fee.net || 0) - paid) * 100) / 100),
  };
};

/** Opens a printable receipt for one payment in a new window. */
export const printReceipt = ({ academyName, student, enrollment, payment }) => {
  const f = receiptFigures(enrollment, payment);
  const row = (label, value, strong = false) =>
    `<tr${strong ? ' class="strong"' : ""}><td>${escape(label)}</td><td class="num">${escape(value)}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(receiptNumber(payment))}</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0A1629;margin:32px;max-width:640px}
  h1{font-size:20px;margin:0}
  .muted{color:#7D8592;font-size:12px}
  .head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0A1629;padding-bottom:12px;margin-bottom:16px}
  .amount{font-size:28px;font-weight:700;margin:8px 0 2px}
  table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}
  td{padding:6px 0;border-bottom:1px solid #EEF3F9}
  .num{text-align:right;font-variant-numeric:tabular-nums}
  .strong td{font-weight:700}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;font-size:14px}
  footer{margin-top:28px;font-size:11px;color:#91929E}
  @media print{button{display:none}}
</style></head><body>
<div class="head">
  <div><h1>${escape(academyName)}</h1><div class="muted">Fee receipt</div></div>
  <div class="muted" style="text-align:right">Receipt no. <b>${escape(receiptNumber(payment))}</b><br>Date ${escape(fmtDay(payment.date))}</div>
</div>
<div class="grid">
  <div><span class="muted">Student</span><br><b>${escape(student.name)}</b> (${escape(student.studentId)})</div>
  <div><span class="muted">Course</span><br><b>${escape(enrollment.course?.name || "")}</b>${enrollment.batch?.name ? ` · ${escape(enrollment.batch.name)}` : ""}</div>
</div>
<p class="muted" style="margin-top:18px">Amount received</p>
<div class="amount">${escape(fmtMoney(payment.amount))}</div>
<div class="muted">${escape(PAYMENT_MODE_LABELS[payment.mode] || payment.mode)}${payment.reference ? ` · Ref ${escape(payment.reference)}` : ""}</div>
<table>
  ${row("Course fee", fmtMoney(f.courseFee))}
  ${f.discount > 0 ? row("Discount", `− ${fmtMoney(f.discount)}`) : ""}
  ${row("Admission fee", f.admission > 0 ? fmtMoney(f.admission) : f.admissionExcluded ? "Excluded" : "None")}
  ${row("Total payable", fmtMoney(f.net), true)}
  ${row("Paid up to this receipt", fmtMoney(f.paid))}
  ${row("Balance after this receipt", fmtMoney(f.balance), true)}
</table>
<footer>Computer-generated receipt. No signature needed.</footer>
<p><button onclick="window.print()">Print</button></p>
</body></html>`;
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
};
