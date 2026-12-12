import React, { useEffect, useState } from "react";
import { Field, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { useSubmitScorecard } from "../hooks/useHr";
import { RECOMMENDATION } from "../utils";

const SCORE_HINTS = { 1: "Poor", 2: "Below need", 3: "OK", 4: "Good", 5: "Excellent" };

/** 1–5 marks per criterion, a comment and Hire / Hold / Reject. */
const ScorecardForm = ({ interview, onDone, onCancel }) => {
  const mine = interview.mine;
  const [marks, setMarks] = useState({});
  const [comment, setComment] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const submit = useSubmitScorecard();

  useEffect(() => {
    setMarks(Object.fromEntries((mine?.marks || []).map((m) => [m.key, m.score])));
    setComment(mine?.comment || "");
    setRecommendation(mine?.recommendation || "");
  }, [mine, interview._id]);

  const criteria = interview.criteria || [];
  const complete = criteria.every((c) => marks[c.key]) && recommendation;

  return (
    <div className="space-y-4" data-testid="hr-scorecard-form">
      <div className="space-y-3">
        {criteria.map((c) => (
          <div key={c.key} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-700">{c.label}</span>
            <div className="flex gap-1" role="radiogroup" aria-label={c.label}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={marks[c.key] === n}
                  title={SCORE_HINTS[n]}
                  onClick={() => setMarks((m) => ({ ...m, [c.key]: n }))}
                  className={`w-9 h-9 rounded-lg border text-sm font-bold transition-colors ${
                    marks[c.key] === n
                      ? "bg-[#3F8CFF] border-[#3F8CFF] text-white"
                      : marks[c.key] > n
                        ? "bg-blue-50 border-blue-100 text-blue-600"
                        : "bg-white border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
        <p className="text-[11px] text-slate-400">1 Poor · 2 Below need · 3 OK · 4 Good · 5 Excellent</p>
      </div>

      <Field label="Your decision" required>
        <div className="flex gap-2">
          {Object.entries(RECOMMENDATION).map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setRecommendation(k)}
              className={`flex-1 h-10 rounded-xl border text-sm font-semibold transition-colors ${
                recommendation === k ? v.active : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Comment">
        <textarea className={inputCls} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Strengths, concerns, anything HR should know" />
      </Field>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className={btnGhost} onClick={onCancel}>
            Cancel
          </button>
        )}
        <button
          type="button"
          className={btnPrimary}
          disabled={!complete || submit.isPending}
          onClick={() =>
            submit.mutate(
              { id: interview._id, marks: criteria.map((c) => ({ key: c.key, score: marks[c.key] })), comment, recommendation },
              { onSuccess: (res) => onDone?.(res) }
            )
          }
        >
          {submit.isPending ? "Saving…" : mine ? "Update my marks" : "Submit marks"}
        </button>
      </div>
    </div>
  );
};

export default ScorecardForm;
