import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FiArrowLeft, FiArrowRight, FiCheckCircle, FiCircle, FiClock, FiSend } from "react-icons/fi";
import { studentApi } from "../studentClient";
import { Panel } from "../ui";

const AUTOSAVE_MS = 15000;

const clock = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

const answered = (q, a) => (q.kind === "mcq" ? a?.choice !== null && a?.choice !== undefined : Boolean(a?.text?.trim()));

/**
 * The online test. The deadline comes from the server (clock difference
 * corrected); answers autosave every 15 s and when moving between
 * questions, and the test hands itself in when time runs out.
 */
const TakeExam = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [test, setTest] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const dirty = useRef(new Set());
  const offset = useRef(0);
  const done = useRef(false);
  const lastAuto = useRef(0);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const finish = useCallback(
    (message, ok = true) => {
      done.current = true;
      queryClient.invalidateQueries({ queryKey: ["student-portal"] });
      if (ok) toast.success(message);
      else toast.error(message);
      navigate("/student/exams", { replace: true });
    },
    [navigate, queryClient]
  );

  // start, or resume the attempt already running
  useEffect(() => {
    let cancelled = false;
    studentApi
      .startExam(id)
      .then((res) => {
        if (cancelled) return;
        offset.current = new Date(res.serverNow).getTime() - Date.now();
        setAnswers(Object.fromEntries(res.answers.map((a) => [String(a.question), { choice: a.choice, text: a.text || "" }])));
        setTest({ ...res, resumed: res.answers.length > 0 });
      })
      .catch((err) => !cancelled && setLoadError(err?.message || "Could not open the test"));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const payload = (all = false) => {
    const ids = all ? Object.keys(answersRef.current) : [...dirty.current];
    return ids.map((q) => ({ question: q, choice: answersRef.current[q]?.choice ?? null, text: answersRef.current[q]?.text || "" }));
  };

  const save = useCallback(async () => {
    if (done.current || !dirty.current.size) return;
    const list = payload();
    dirty.current.clear();
    setSaving(true);
    try {
      await studentApi.saveExamAnswers({ id, answers: list });
      setSavedAt(new Date());
    } catch (err) {
      list.forEach((a) => dirty.current.add(String(a.question)));
      if (/time is up|already submitted/i.test(err?.message || "")) finish(err.message, false);
    } finally {
      setSaving(false);
    }
  }, [id, finish]);

  const submit = useCallback(
    async (auto = false) => {
      if (done.current) return;
      setSubmitting(true);
      try {
        await studentApi.submitExam({ id, answers: payload(true) });
        finish(auto ? "Time is up. Your test was submitted." : "Test submitted. Your result will show once it is published.");
      } catch (err) {
        if (/time is up|already submitted/i.test(err?.message || "")) finish(err.message, false);
        else toast.error(err?.message || "Could not submit. Check your connection and try again.");
      } finally {
        setSubmitting(false);
        setConfirming(false);
      }
    },
    [id, finish]
  );

  // ticking clock, autosave and auto-submit
  useEffect(() => {
    if (!test) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const autosave = setInterval(save, AUTOSAVE_MS);
    return () => {
      clearInterval(tick);
      clearInterval(autosave);
    };
  }, [test, save]);

  const remaining = test ? new Date(test.deadline).getTime() - (now + offset.current) : 0;
  useEffect(() => {
    // time is up: hand in (retrying every 10 s if the network fails)
    if (test && remaining <= 0 && !done.current && !submitting && Date.now() - lastAuto.current > 10000) {
      lastAuto.current = Date.now();
      submit(true);
    }
  }, [test, remaining, submitting, submit]);

  // warn before closing the tab mid-test
  useEffect(() => {
    if (!test) return undefined;
    const warn = (e) => {
      if (done.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [test]);

  if (loadError) {
    return (
      <Panel>
        <div className="text-center py-10">
          <p className="text-[#0A1629] font-semibold">{loadError}</p>
          <Link to="/student/exams" className="inline-block mt-3 text-sm font-bold text-[#3F8CFF]">
            Back to exams
          </Link>
        </div>
      </Panel>
    );
  }
  if (!test) {
    return (
      <Panel>
        <p className="text-sm text-[#7D8592] text-center py-10">Opening the test…</p>
      </Panel>
    );
  }

  const questions = test.questions;
  const q = questions[index];
  const a = answers[q._id] || { choice: null, text: "" };
  const count = questions.filter((x) => answered(x, answers[x._id])).length;
  const low = remaining < 60000;

  const setAnswer = (patch) => {
    setAnswers((all) => ({ ...all, [q._id]: { ...(all[q._id] || { choice: null, text: "" }), ...patch } }));
    dirty.current.add(q._id);
  };
  const go = (i) => {
    setIndex(i);
    save();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-3">
      <div className="bg-white rounded-[24px] p-4 md:p-5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-[#0A1629] truncate">{test.exam.title}</h1>
          <p className="text-xs text-[#7D8592]">
            {count} of {questions.length} answered · {test.exam.totalMarks} marks ·{" "}
            {saving ? "saving…" : savedAt ? `saved ${savedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : "answers save automatically"}
          </p>
        </div>
        <div
          className={`flex items-center gap-2 h-11 px-4 rounded-2xl font-bold tabular-nums text-lg ${low ? "bg-red-50 text-red-600" : "bg-[#F4F9FD] text-[#0A1629]"}`}
          role="timer"
          aria-label="Time left"
          data-testid="exam-timer"
        >
          <FiClock /> {clock(remaining)}
        </div>
      </div>

      {test.resumed && index === 0 && (
        <p className="text-xs text-blue-800 bg-blue-50 rounded-2xl p-3">Welcome back. Your saved answers were restored and the timer kept running.</p>
      )}
      {test.exam.instructions && index === 0 && <p className="text-xs text-[#7D8592] bg-white rounded-2xl p-3 whitespace-pre-wrap">{test.exam.instructions}</p>}

      <Panel>
        <div className="flex items-start justify-between gap-3 mb-4">
          <p className="text-xs font-bold text-[#91929E] uppercase">
            Question {index + 1} of {questions.length}
          </p>
          <span className="text-xs text-[#91929E] shrink-0">
            {q.marks} mark{q.marks === 1 ? "" : "s"}
          </span>
        </div>
        <p className="text-base font-semibold text-[#0A1629] whitespace-pre-wrap" data-testid="exam-question">
          {q.text}
        </p>
        {q.kind === "mcq" ? (
          <div className="mt-4 space-y-2" role="radiogroup">
            {q.options.map((o, k) => {
              const on = a.choice === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setAnswer({ choice: on ? null : k })}
                  className={`w-full text-left flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors ${
                    on ? "border-[#3F8CFF] bg-[#ECF3FF] text-[#0A1629] font-semibold" : "border-[#EEF3F9] text-[#0A1629] hover:border-slate-300"
                  }`}
                >
                  {on ? <FiCheckCircle className="text-[#3F8CFF] shrink-0 w-5 h-5" /> : <FiCircle className="text-slate-300 shrink-0 w-5 h-5" />}
                  {o}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4">
            <textarea
              className="w-full min-h-[160px] p-3 rounded-2xl border border-slate-200 text-sm outline-none focus:border-[#3F8CFF]"
              placeholder="Type your answer"
              maxLength={2000}
              value={a.text}
              onChange={(e) => setAnswer({ text: e.target.value })}
              onBlur={save}
            />
            <p className="text-[11px] text-[#91929E] text-right">{a.text.length} / 2000</p>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 mt-6">
          <button
            type="button"
            className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-[#F4F9FD] text-[#0A1629] text-sm font-bold disabled:opacity-40"
            onClick={() => go(index - 1)}
            disabled={index === 0}
          >
            <FiArrowLeft /> Previous
          </button>
          {index < questions.length - 1 ? (
            <button type="button" className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-[#3F8CFF] text-white text-sm font-bold" onClick={() => go(index + 1)}>
              Next <FiArrowRight />
            </button>
          ) : (
            <button type="button" className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-emerald-600 text-white text-sm font-bold" onClick={() => setConfirming(true)}>
              <FiSend /> Submit test
            </button>
          )}
        </div>
      </Panel>

      <Panel title="Questions" subtitle="Tap a number to jump to it">
        <div className="flex flex-wrap gap-2">
          {questions.map((x, i) => {
            const isOn = i === index;
            const isDone = answered(x, answers[x._id]);
            return (
              <button
                key={x._id}
                type="button"
                onClick={() => go(i)}
                className={`w-10 h-10 rounded-xl text-sm font-bold ${
                  isOn ? "ring-2 ring-[#3F8CFF] " : ""
                }${isDone ? "bg-[#3F8CFF] text-white" : "bg-[#F4F9FD] text-[#7D8592]"}`}
                aria-label={`Question ${i + 1}${isDone ? ", answered" : ""}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[14px] bg-emerald-600 text-white text-sm font-bold"
          onClick={() => setConfirming(true)}
        >
          <FiSend /> Submit test
        </button>
      </Panel>

      {confirming && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => !submitting && setConfirming(false)} aria-hidden="true" />
          <div role="dialog" aria-modal="true" className="relative bg-white rounded-[24px] p-6 max-w-sm w-full">
            <h2 className="text-lg font-bold text-[#0A1629]">Submit your test?</h2>
            <p className="text-sm text-[#7D8592] mt-2">
              You answered {count} of {questions.length} questions.
              {count < questions.length && " Unanswered questions get 0 marks."} You can&apos;t change answers after submitting.
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button className="h-10 px-4 rounded-xl bg-[#F4F9FD] text-[#0A1629] text-sm font-bold" onClick={() => setConfirming(false)} disabled={submitting}>
                Keep working
              </button>
              <button className="h-10 px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold disabled:opacity-60" onClick={() => submit(false)} disabled={submitting}>
                {submitting ? "Submitting…" : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TakeExam;
