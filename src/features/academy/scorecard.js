import { EXAM_RESULT, EXAM_TYPES, fmtExamTime, fmtMarks } from "./utils";

const escape = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmtPct = (v) => (v === null || v === undefined ? "—" : `${Math.round(v * 100) / 100}%`);

/**
 * Printable scorecards, one page per card. Each card:
 * { student: { name, studentId }, exam: { title, type, isFinal, attempt,
 * startsAt, totalMarks, passPercent, moduleTitle, course, batch },
 * result: { attendance, marks, percent, grade, result, remarks },
 * history: [{ attempt, marks, percent, result }] }.
 */
export const printScorecards = ({ academyName, cards, title = "Scorecard" }) => {
  const card = ({ student, exam, result, history = [] }) => {
    const r = result || {};
    const status = EXAM_RESULT[r.result]?.label || "—";
    const tone = r.result === "pass" ? "#047857" : r.result === "fail" ? "#B91C1C" : "#475569";
    const past = history.filter((h) => h.attempt !== exam.attempt);
    return `<section class="card">
<div class="head">
  <div><h1>${escape(academyName)}</h1><div class="muted">${exam.isFinal ? "Final exam scorecard" : "Exam scorecard"}</div></div>
  <div class="muted" style="text-align:right">${escape(fmtExamTime(exam.startsAt))}${exam.attempt > 1 ? `<br>Attempt ${exam.attempt}` : ""}</div>
</div>
<div class="grid">
  <div><span class="muted">Student</span><br><b>${escape(student.name)}</b>${student.studentId ? ` (${escape(student.studentId)})` : ""}</div>
  <div><span class="muted">Course</span><br><b>${escape(exam.course?.name || "")}</b>${exam.batch?.name ? ` · ${escape(exam.batch.name)}` : ""}</div>
  <div><span class="muted">Exam</span><br><b>${escape(exam.title)}</b></div>
  <div><span class="muted">Type</span><br>${escape(EXAM_TYPES[exam.type]?.label || exam.type)}${exam.moduleTitle ? ` · ${escape(exam.moduleTitle)}` : ""}</div>
</div>
<div class="score">
  <div><span class="muted">Marks</span><div class="big">${escape(r.attendance === "absent" ? "Absent" : fmtMarks(r.marks, exam.totalMarks))}</div></div>
  <div><span class="muted">Percentage</span><div class="big">${escape(fmtPct(r.percent))}</div></div>
  <div><span class="muted">Grade</span><div class="big">${escape(r.grade || "—")}</div></div>
  <div><span class="muted">Result</span><div class="big" style="color:${tone}">${escape(status)}</div></div>
</div>
<p class="muted">Pass mark ${escape(exam.passPercent)}%</p>
${r.remarks ? `<p><span class="muted">Remarks</span><br>${escape(r.remarks)}</p>` : ""}
${
  past.length
    ? `<table><tr><th>Earlier attempt</th><th>Marks</th><th>%</th><th>Result</th></tr>${past
        .map((h) => `<tr><td>Attempt ${h.attempt}</td><td>${escape(fmtMarks(h.marks, exam.totalMarks))}</td><td>${escape(fmtPct(h.percent))}</td><td>${escape(EXAM_RESULT[h.result]?.label || "—")}</td></tr>`)
        .join("")}</table>`
    : ""
}
<footer>Computer-generated scorecard.</footer>
</section>`;
  };

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0A1629;margin:32px}
  .card{max-width:680px;margin:0 auto 48px;page-break-after:always}
  .card:last-of-type{page-break-after:auto}
  h1{font-size:20px;margin:0}
  .muted{color:#7D8592;font-size:12px}
  .head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0A1629;padding-bottom:12px;margin-bottom:16px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;font-size:14px}
  .score{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:22px 0 6px;padding:14px;border:1px solid #E4EAF2;border-radius:12px}
  .big{font-size:22px;font-weight:700;margin-top:2px}
  table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
  th{text-align:left;color:#7D8592;font-weight:600;font-size:11px;text-transform:uppercase}
  td,th{padding:6px 0;border-bottom:1px solid #EEF3F9}
  footer{margin-top:24px;font-size:11px;color:#91929E}
  @media print{button{display:none}}
</style></head><body>
${cards.map(card).join("")}
<p style="text-align:center"><button onclick="window.print()">Print</button></p>
</body></html>`;
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
};
