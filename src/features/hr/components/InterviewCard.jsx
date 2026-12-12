import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiCheck, FiClock, FiEdit2, FiExternalLink, FiFileText, FiMapPin, FiPhone, FiVideo, FiX } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import { ConfirmModal, StatusBadge, btnSmall } from "../../accounts/components/ui";
import { openHrFile } from "../api/hrApi";
import { useCancelInterview, useSetInterviewStatus } from "../hooks/useHr";
import ScorecardForm from "./ScorecardForm";
import { INTERVIEW_STATUS, MODE_LABELS, RECOMMENDATION, errorMessage, fmtWhen, waLink } from "../utils";

const ModeIcon = ({ mode }) => (mode === "online" ? <FiVideo /> : mode === "phone" ? <FiPhone /> : <FiMapPin />);

const Score = ({ value }) =>
  value == null ? (
    <span className="text-slate-400">—</span>
  ) : (
    <span className={`font-bold tabular-nums ${value >= 4 ? "text-emerald-600" : value >= 3 ? "text-amber-600" : "text-red-600"}`}>{value.toFixed(1)}</span>
  );

/** Marks given on one interview, one block per interviewer. */
export const Scorecards = ({ interview }) => {
  if (interview.hidden) {
    const done = interview.interviewers.filter((u) => u.submitted).length;
    return (
      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl px-3 py-2">
        Submit your own marks to see the others'. {done} of {interview.interviewers.length} marked.
      </p>
    );
  }
  if (!interview.scorecards.length) return null;
  const labels = Object.fromEntries((interview.criteria || []).map((c) => [c.key, c.label]));
  return (
    <div className="space-y-2">
      {interview.scorecards.map((c) => (
        <div key={c.interviewer?._id} className="rounded-xl border border-slate-100 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">{c.interviewer?.name}</p>
            <div className="flex items-center gap-2 text-xs">
              <Score value={c.average} />
              <StatusBadge status={c.recommendation} map={RECOMMENDATION} />
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
            {c.marks.map((m) => (
              <span key={m.key} className="text-[11px] text-slate-500">
                {labels[m.key] || m.key}: <b className="text-slate-700">{m.score}</b>
              </span>
            ))}
          </div>
          {c.comment && <p className="text-xs text-slate-600 mt-1.5 whitespace-pre-wrap">{c.comment}</p>}
        </div>
      ))}
    </div>
  );
};

/**
 * One interview: when, how, who, marks. HR actions (change / cancel / done /
 * didn't come) when `canManage`; the marking form for its interviewers.
 */
const InterviewCard = ({ interview: i, canManage, onEdit, showCandidate, linkCandidate = true, startOpen = false }) => {
  const [marking, setMarking] = useState(startOpen && i.canMark && !i.mine);
  const [cancelling, setCancelling] = useState(false);
  const cancel = useCancelInterview();
  const setStatus = useSetInterviewStatus();
  const past = new Date(i.scheduledAt) < new Date();
  const s = i.summary;

  const waText = `Hi ${i.candidate?.name}, your ${i.job?.title || ""} interview (${i.roundName}) is on ${fmtWhen(i.scheduledAt)}.${
    i.mode === "online" && i.meetLink ? ` Join: ${i.meetLink}` : i.mode === "in_person" && i.location ? ` Place: ${i.location}` : ""
  }`;

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4" data-testid="hr-interview-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {showCandidate &&
              i.candidate &&
              (linkCandidate ? (
                <Link to={`/hr/candidates/${i.candidate._id}`} className="text-sm font-bold text-slate-800 hover:text-[#3F8CFF]">
                  {i.candidate.name}
                </Link>
              ) : (
                <span className="text-sm font-bold text-slate-800">{i.candidate.name}</span>
              ))}
            <span className={`text-sm ${showCandidate ? "text-slate-500" : "font-bold text-slate-800"}`}>{i.roundName}</span>
            <StatusBadge status={i.status} map={INTERVIEW_STATUS} />
          </div>
          {showCandidate && i.job && <p className="text-[11px] text-slate-400">{i.job.title}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-600">
            <span className="flex items-center gap-1">
              <FiClock /> {fmtWhen(i.scheduledAt)} · {i.durationMin} min
            </span>
            <span className="flex items-center gap-1">
              <ModeIcon mode={i.mode} /> {MODE_LABELS[i.mode]}
              {i.mode === "in_person" && i.location ? `: ${i.location}` : ""}
            </span>
            {i.mode === "online" && i.meetLink && (
              <a href={i.meetLink} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[#3F8CFF] font-semibold hover:underline">
                <FiExternalLink /> Join
              </a>
            )}
          </div>
        </div>
        {s && s.submitted > 0 && (
          <div className="text-right">
            <p className="text-lg leading-none">
              <Score value={s.average} />
              <span className="text-xs text-slate-400"> /5</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {s.recommendations.hire} hire · {s.recommendations.hold} hold · {s.recommendations.reject} reject
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mt-3">
        {i.interviewers.map((u) => (
          <span
            key={u._id}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              u.submitted ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
            }`}
            title={u.submitted ? "Marked" : "Not marked yet"}
          >
            {u.submitted && <FiCheck />}
            {u.name}
          </span>
        ))}
      </div>

      {i.note && <p className="text-xs text-slate-500 mt-2">Note: {i.note}</p>}
      {i.status === "cancelled" && i.cancelReason && <p className="text-xs text-slate-500 mt-2">Cancelled: {i.cancelReason}</p>}

      {(i.scorecards.length > 0 || i.hidden) && (
        <div className="mt-3">
          <Scorecards interview={i} />
        </div>
      )}

      {marking && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <ScorecardForm interview={i} onDone={() => setMarking(false)} onCancel={() => setMarking(false)} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-3">
        {i.canMark && !marking && i.status !== "no_show" && (
          <button className={i.mine ? btnSmall : `${btnSmall} !bg-[#3F8CFF] !text-white !border-[#3F8CFF]`} onClick={() => setMarking(true)} data-testid="hr-mark-button">
            {i.mine ? "Change my marks" : "Mark candidate"}
          </button>
        )}
        {i.candidate?.hasResume && (
          <button
            className={btnSmall}
            onClick={() => openHrFile(`/interviews/${i._id}/resume`, { fileName: "resume" }).catch((e) => toast.error(errorMessage(e)))}
          >
            <FiFileText /> Resume
          </button>
        )}
        {canManage && i.status === "scheduled" && (
          <>
            {i.candidate?.phone && (
              <a className={btnSmall} href={waLink(i.candidate.phone, waText)} target="_blank" rel="noreferrer">
                <FaWhatsapp className="text-emerald-600" /> Send to candidate
              </a>
            )}
            <button className={btnSmall} onClick={() => onEdit?.(i)}>
              <FiEdit2 /> Change
            </button>
            {past && (
              <>
                <button className={btnSmall} onClick={() => setStatus.mutate({ id: i._id, status: "completed" })}>
                  <FiCheck /> Done
                </button>
                {!i.scorecards.length && !i.interviewers.some((u) => u.submitted) && (
                  <button className={btnSmall} onClick={() => setStatus.mutate({ id: i._id, status: "no_show" })}>
                    Didn't come
                  </button>
                )}
              </>
            )}
            <button className={`${btnSmall} hover:text-red-600`} onClick={() => setCancelling(true)}>
              <FiX /> Cancel
            </button>
          </>
        )}
        {canManage && i.status === "no_show" && (
          <button className={btnSmall} onClick={() => setStatus.mutate({ id: i._id, status: "scheduled" })}>
            Undo "didn't come"
          </button>
        )}
      </div>

      <ConfirmModal
        isOpen={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel interview?"
        message={`The interviewers will be told.${i.candidate?.email ? " The candidate isn't emailed; tell them yourself if needed." : ""}`}
        reasonLabel="Reason (optional)"
        confirmLabel="Cancel interview"
        danger
        busy={cancel.isPending}
        onConfirm={(reason) => cancel.mutate({ id: i._id, reason }, { onSuccess: () => setCancelling(false) })}
      />
    </div>
  );
};

export default InterviewCard;
