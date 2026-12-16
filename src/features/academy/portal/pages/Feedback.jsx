import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FiStar, FiUser } from "react-icons/fi";
import { studentApi } from "../studentClient";
import { PageTitle, Panel } from "../ui";
import { fmtDay } from "../../utils";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

const Stars = ({ label, value, onChange }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 py-1.5">
    <span className="text-sm text-[#0A1629]">{label}</span>
    <span className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} - ${WORDS[n]}`}
          title={WORDS[n]}
          onClick={() => onChange(n)}
          className={`w-8 h-8 rounded-lg flexCenter transition-colors ${n <= (value || 0) ? "text-amber-500" : "text-slate-300 hover:text-amber-300"}`}
        >
          <FiStar className={`w-5 h-5 ${n <= (value || 0) ? "fill-current" : ""}`} />
        </button>
      ))}
      <span className="w-20 text-xs text-[#91929E]">{WORDS[value] || ""}</span>
    </span>
  </div>
);

const RatingForm = ({ enrollment, target, criteria, onDone }) => {
  const queryClient = useQueryClient();
  const [ratings, setRatings] = useState(target.feedback?.ratings || {});
  const [comment, setComment] = useState(target.feedback?.comment || "");
  const save = useMutation({
    mutationFn: studentApi.giveFeedback,
    onSuccess: () => {
      toast.success("Thank you for your feedback");
      queryClient.invalidateQueries({ queryKey: ["student-portal", "feedback"] });
      onDone();
    },
    onError: (err) => toast.error(err?.message || "Could not save"),
  });
  const ready = criteria.every((c) => ratings[c.key] >= 1);

  return (
    <div className="pt-3 mt-3 border-t border-[#EEF3F9]">
      {criteria.map((c) => (
        <Stars key={c.key} label={c.label} value={ratings[c.key]} onChange={(n) => setRatings((r) => ({ ...r, [c.key]: n }))} />
      ))}
      <label className="block mt-2">
        <span className="block text-xs font-semibold text-slate-600 mb-1">Anything else? (optional)</span>
        <textarea
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#3F8CFF]"
          rows={2}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      <button
        disabled={!ready || save.isPending}
        onClick={() => save.mutate({ enrollment, module: target.module, ratings, comment })}
        className="mt-3 w-full h-11 rounded-xl bg-[#3F8CFF] text-white font-semibold disabled:opacity-50"
      >
        {save.isPending ? "Saving…" : target.feedback ? "Update feedback" : "Send feedback"}
      </button>
    </div>
  );
};

const Target = ({ enrollment, target, criteria }) => {
  const [open, setOpen] = useState(false);
  const given = target.feedback;
  return (
    <li className="rounded-2xl border border-[#EEF3F9] p-4" data-testid="feedback-target">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#0A1629]">{target.moduleTitle || "Your trainer"}</p>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#7D8592] mt-0.5">
            <FiUser aria-hidden="true" /> {target.faculty.name}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {given && (
            <span className="text-xs text-[#91929E]">
              You gave <b className="text-amber-600">{Number(given.overall).toFixed(1)} ★</b> · {fmtDay(given.updatedAt)}
            </span>
          )}
          <button onClick={() => setOpen((o) => !o)} className="h-9 px-4 rounded-xl bg-[#ECF3FF] text-[#3F8CFF] text-xs font-bold">
            {open ? "Close" : given ? "Edit" : "Rate"}
          </button>
        </div>
      </div>
      {open && <RatingForm enrollment={enrollment} target={target} criteria={criteria} onDone={() => setOpen(false)} />}
    </li>
  );
};

/** Students rate the faculty of each module their batch has started. */
const Feedback = () => {
  const { data, isLoading } = useQuery({ queryKey: ["student-portal", "feedback"], queryFn: studentApi.feedback });
  const groups = data?.groups || [];
  const criteria = data?.criteria || [];

  return (
    <div>
      <PageTitle title="Feedback" subtitle="Rate the faculty who teach you. Only the academy management sees your answers. You can change them any time." />
      {isLoading ? (
        <Panel>
          <p className="text-sm text-[#91929E]">Loading…</p>
        </Panel>
      ) : !groups.some((g) => g.targets.length) ? (
        <Panel>
          <p className="text-sm text-[#7D8592] text-center py-6">There is nothing to rate yet. Modules appear here once your batch has started them.</p>
        </Panel>
      ) : (
        <div className="space-y-3">
          {groups
            .filter((g) => g.targets.length)
            .map((g) => (
              <Panel key={g.enrollment} title={g.course} subtitle={g.batch}>
                <ul className="space-y-2">
                  {g.targets.map((t) => (
                    <Target key={t.module || "trainer"} enrollment={g.enrollment} target={t} criteria={criteria} />
                  ))}
                </ul>
              </Panel>
            ))}
        </div>
      )}
    </div>
  );
};

export default Feedback;
