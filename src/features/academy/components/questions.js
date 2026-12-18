// Helpers for the online test question builder (QuestionBuilder.jsx).

export const newQuestion = (kind = "mcq") =>
  kind === "mcq"
    ? { key: Math.random().toString(36).slice(2), kind, text: "", options: ["", ""], correct: null, marks: 1 }
    : { key: Math.random().toString(36).slice(2), kind, text: "", options: [], correct: null, marks: 5 };

export const questionsTotal = (questions) =>
  Math.round(questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;

/** What's still missing in a question, for the drawer to block saving. */
export const questionProblem = (q, i) => {
  const n = i + 1;
  if (!q.text.trim()) return `Question ${n} has no text`;
  if (!(Number(q.marks) > 0)) return `Question ${n} needs marks`;
  if (q.kind === "mcq") {
    if (q.options.some((o) => !o.trim())) return `Question ${n} has an empty option`;
    if (q.correct === null || q.correct === undefined) return `Tick the correct option in question ${n}`;
  }
  return "";
};
