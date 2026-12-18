import React from "react";
import { FiArrowDown, FiArrowUp, FiCheckCircle, FiCircle, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import { btnGhost, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { newQuestion } from "./questions";

/**
 * Builds an online test: multiple-choice questions (one correct option,
 * marked automatically) and short answers (marked by the evaluator).
 */
const QuestionBuilder = ({ questions, onChange, locked }) => {
  const update = (i, patch) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const move = (i, dir) => {
    const next = [...questions];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
  };
  const remove = (i) => onChange(questions.filter((_, j) => j !== i));
  const setOption = (i, k, value) => update(i, { options: questions[i].options.map((o, j) => (j === k ? value : o)) });
  const addOption = (i) => update(i, { options: [...questions[i].options, ""] });
  const removeOption = (i, k) => {
    const q = questions[i];
    const correct = q.correct === k ? null : q.correct > k ? q.correct - 1 : q.correct;
    update(i, { options: q.options.filter((_, j) => j !== k), correct });
  };

  return (
    <div className="space-y-3">
      {questions.length === 0 && (
        <p className="text-sm text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-xl">No questions yet.</p>
      )}
      {questions.map((q, i) => (
        <div key={q._id || q.key} className="rounded-xl border border-slate-200 p-3 space-y-2 bg-white" data-testid="question">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 w-6">Q{i + 1}</span>
            <select
              className={`${selectCls} !w-auto !py-1.5 !text-xs`}
              value={q.kind}
              disabled={locked}
              onChange={(e) => update(i, e.target.value === "mcq" ? { kind: "mcq", options: ["", ""], correct: null } : { kind: "short", options: [], correct: null })}
              aria-label={`Question ${i + 1} type`}
            >
              <option value="mcq">Multiple choice</option>
              <option value="short">Short answer</option>
            </select>
            <label className="flex items-center gap-1 text-xs text-slate-500 ml-auto">
              Marks
              <input
                type="number"
                min={0}
                step="0.5"
                className={`${inputCls} !w-16 !py-1.5 !text-xs`}
                value={q.marks}
                disabled={locked}
                onChange={(e) => update(i, { marks: e.target.value })}
              />
            </label>
            {!locked && (
              <div className="flex gap-0.5">
                <button type="button" className={btnSmall} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                  <FiArrowUp />
                </button>
                <button type="button" className={btnSmall} disabled={i === questions.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                  <FiArrowDown />
                </button>
                <button type="button" className={btnSmall} onClick={() => remove(i)} aria-label="Remove question">
                  <FiTrash2 />
                </button>
              </div>
            )}
          </div>
          <textarea
            className={inputCls}
            rows={2}
            placeholder="Question"
            value={q.text}
            disabled={locked}
            onChange={(e) => update(i, { text: e.target.value })}
          />
          {q.kind === "mcq" ? (
            <div className="space-y-1.5">
              {q.options.map((o, k) => {
                const right = q.correct === k;
                return (
                  <div key={k} className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => update(i, { correct: k })}
                      className={`shrink-0 ${right ? "text-emerald-600" : "text-slate-300 hover:text-slate-500"}`}
                      title={right ? "Correct answer" : "Mark as the correct answer"}
                      aria-label={`Option ${k + 1} is correct`}
                      aria-pressed={right}
                    >
                      {right ? <FiCheckCircle className="w-5 h-5" /> : <FiCircle className="w-5 h-5" />}
                    </button>
                    <input
                      className={`${inputCls} !py-1.5 ${right ? "!border-emerald-300 !bg-emerald-50/40" : ""}`}
                      placeholder={`Option ${k + 1}`}
                      value={o}
                      disabled={locked}
                      onChange={(e) => setOption(i, k, e.target.value)}
                    />
                    {!locked && q.options.length > 2 && (
                      <button type="button" className="text-slate-300 hover:text-red-500" onClick={() => removeOption(i, k)} aria-label="Remove option">
                        <FiX />
                      </button>
                    )}
                  </div>
                );
              })}
              {!locked && q.options.length < 6 && (
                <button type="button" className="text-xs font-semibold text-[#3F8CFF] hover:underline ml-7" onClick={() => addOption(i)}>
                  + Add option
                </button>
              )}
              {q.correct === null && <p className="text-[11px] text-amber-600 ml-7">Tick the circle next to the correct option.</p>}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">The student types an answer; the evaluator gives the marks.</p>
          )}
        </div>
      ))}
      {!locked && (
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={() => onChange([...questions, newQuestion("mcq")])}>
            <FiPlus /> Multiple choice
          </button>
          <button type="button" className={btnGhost} onClick={() => onChange([...questions, newQuestion("short")])}>
            <FiPlus /> Short answer
          </button>
        </div>
      )}
    </div>
  );
};

export default QuestionBuilder;
