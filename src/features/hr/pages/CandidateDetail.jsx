import React, { useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiCalendar, FiDownload, FiEdit2, FiExternalLink, FiMail, FiPhone, FiPlus, FiTrash2, FiUpload } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import {
  Card,
  ConfirmModal,
  ErrorState,
  PageHeader,
  SegmentedTabs,
  Spinner,
  StatusBadge,
  btnGhost,
  btnPrimary,
  btnSmall,
  inputCls,
} from "../../accounts/components/ui";
import { useHr } from "../context";
import { openHrFile } from "../api/hrApi";
import {
  useAddComment,
  useCandidate,
  useCandidateInterviews,
  useDeleteCandidate,
  useDeleteComment,
  useRemoveResume,
  useUploadResume,
} from "../hooks/useHr";
import CandidateDrawer from "../components/CandidateDrawer";
import StageMoveModal, { allowedMoves } from "../components/StageMoveModal";
import InterviewCard from "../components/InterviewCard";
import InterviewDrawer from "../components/InterviewDrawer";
import DetailsTab from "../components/DetailsTab";
import OfferTab from "../components/OfferTab";
import { EMPLOYMENT_LABELS, SOURCE_LABELS, STAGE, errorMessage, fmtDateTime, fmtMoney, fmtSize, waLink } from "../utils";

const Info = ({ label, children }) => (
  <div>
    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{label}</p>
    <p className="text-sm text-slate-700 mt-0.5 break-words">{children || "—"}</p>
  </div>
);

/** Where the candidate is in the pipeline, with buttons for the next moves. */
const StageBar = ({ candidate, canMove, onMove }) => {
  const order = ["applied", "screening", "interview", "offer", "hired"];
  const closed = candidate.stage === "rejected" || candidate.stage === "withdrawn";
  const at = order.indexOf(candidate.stage);
  const moves = allowedMoves(candidate);
  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4 mb-4">
      <div className="flex items-center gap-1 overflow-x-auto">
        {order.map((s, i) => (
          <div key={s} className="flex items-center gap-1 shrink-0">
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                s === candidate.stage ? STAGE[s].cls + " ring-1 ring-current" : !closed && i < at ? "text-emerald-600" : "text-slate-400"
              }`}
            >
              {STAGE[s].label}
            </span>
            {i < order.length - 1 && <span className="text-slate-300">›</span>}
          </div>
        ))}
        {closed && <StatusBadge status={candidate.stage} map={STAGE} />}
      </div>
      {closed && candidate.closeReason && <p className="text-xs text-red-600 mt-2">Reason: {candidate.closeReason}</p>}
      {canMove && moves.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {moves.map((s) => (
            <button
              key={s}
              className={s === "rejected" || s === "withdrawn" ? `${btnSmall} text-red-600 border-red-200 hover:bg-red-50` : btnSmall}
              onClick={() => onMove(s)}
              data-testid={`hr-move-${s}`}
            >
              {s === "rejected" ? "Reject" : s === "withdrawn" ? "Withdrawn" : s === "hired" ? "Mark hired" : `Move to ${STAGE[s].label}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const Notes = ({ candidate }) => {
  const [text, setText] = useState("");
  const add = useAddComment();
  const remove = useDeleteComment();
  return (
    <Card title="Notes" subtitle="Screening calls, impressions, anything the team should know.">
      <div className="flex gap-2">
        <textarea className={inputCls} rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note" />
        <button
          className={btnPrimary}
          disabled={!text.trim() || add.isPending}
          onClick={() => add.mutate({ id: candidate._id, text }, { onSuccess: () => setText("") })}
        >
          Add
        </button>
      </div>
      <ul className="mt-4 space-y-3">
        {[...(candidate.comments || [])].reverse().map((m) => (
          <li key={m._id} className="group">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">
                {m.viaWebsite ? "From the website" : m.by?.name || "Someone"} <span className="font-normal text-slate-400">· {fmtDateTime(m.at)}</span>
              </p>
              <button
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600"
                onClick={() => remove.mutate({ id: candidate._id, commentId: m._id })}
                aria-label="Remove note"
              >
                <FiTrash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap mt-0.5">{m.text}</p>
          </li>
        ))}
        {!candidate.comments?.length && <li className="text-xs text-slate-400">No notes yet.</li>}
      </ul>
    </Card>
  );
};

const Resume = ({ candidate, canEdit }) => {
  const inputRef = useRef(null);
  const upload = useUploadResume();
  const remove = useRemoveResume();
  const r = candidate.resume;
  const open = (download) =>
    openHrFile(`/candidates/${candidate._id}/resume${download ? "?download=1" : ""}`, { download, fileName: r?.fileName }).catch((e) =>
      toast.error(errorMessage(e))
    );
  return (
    <Card title="Resume">
      {r ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-700 truncate">{r.fileName}</p>
            <p className="text-[11px] text-slate-400">{fmtSize(r.size)}</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button className={btnSmall} onClick={() => open(false)}>
              <FiExternalLink /> Open
            </button>
            <button className={btnSmall} onClick={() => open(true)} aria-label="Download resume">
              <FiDownload />
            </button>
            {canEdit && (
              <button className={`${btnSmall} hover:text-red-600`} onClick={() => remove.mutate(candidate._id)} aria-label="Remove resume">
                <FiTrash2 />
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-400">No resume uploaded.</p>
      )}
      {canEdit && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 10 * 1024 * 1024) return toast.error("The resume is larger than 10 MB");
              upload.mutate({ id: candidate._id, file });
            }}
          />
          <button className={`${btnSmall} mt-3`} onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
            <FiUpload /> {upload.isPending ? "Uploading…" : r ? "Replace" : "Upload resume"}
          </button>
        </>
      )}
    </Card>
  );
};

const Activity = ({ candidate }) => (
  <Card title="Stage history">
    <ol className="relative border-l border-slate-200 ml-2 space-y-4">
      {[...(candidate.stageHistory || [])].reverse().map((h, i) => (
        <li key={i} className="ml-4">
          <span className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${STAGE[h.to]?.dot || "bg-slate-300"}`} />
          <p className="text-sm text-slate-700">
            {h.from ? (
              <>
                {STAGE[h.from]?.label || h.from} → <b>{STAGE[h.to]?.label || h.to}</b>
              </>
            ) : (
              <>Added as <b>{STAGE[h.to]?.label || h.to}</b></>
            )}
          </p>
          <p className="text-[11px] text-slate-400">
            {fmtDateTime(h.at)}
            {h.by?.name ? ` · ${h.by.name}` : ""}
          </p>
          {h.note && h.note !== "Added" && <p className="text-xs text-slate-600 mt-0.5">{h.note}</p>}
        </li>
      ))}
    </ol>
  </Card>
);

const InterviewsTab = ({ candidate, canSchedule }) => {
  const { data, isLoading } = useCandidateInterviews(candidate._id);
  const [drawer, setDrawer] = useState(null); // {} = new, interview = edit
  const interviews = data?.interviews || [];
  const score = data?.score;
  const open = ["applied", "screening", "interview", "offer"].includes(candidate.stage);
  const withRounds = { ...candidate, interviewRounds: interviews.filter((i) => i.status !== "cancelled").map((i) => i.roundName) };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {score?.rounds ? (
          <div className="bg-white border border-slate-100 rounded-2xl px-4 py-3 flex items-center gap-6" data-testid="hr-overall-score">
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Overall</p>
              <p className="text-xl font-bold text-slate-800 tabular-nums">
                {score.average != null ? score.average.toFixed(1) : "—"}
                <span className="text-xs text-slate-400 font-normal"> /5</span>
              </p>
            </div>
            <div className="text-xs text-slate-600">
              <p>{score.rounds} round{score.rounds === 1 ? "" : "s"} marked</p>
              <p>
                <b className="text-emerald-600">{score.recommendations.hire}</b> hire · <b className="text-amber-600">{score.recommendations.hold}</b> hold ·{" "}
                <b className="text-red-600">{score.recommendations.reject}</b> reject
              </p>
            </div>
          </div>
        ) : (
          <span />
        )}
        {canSchedule && open && (
          <button className={btnPrimary} onClick={() => setDrawer({})} data-testid="hr-book-interview">
            <FiPlus /> Book interview
          </button>
        )}
      </div>
      {isLoading ? (
        <Spinner />
      ) : interviews.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-2xl p-8 text-center">
          <FiCalendar className="w-6 h-6 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 mt-2">No interviews yet</p>
          {canSchedule && open && <p className="text-xs text-slate-500 mt-1">Book the first round; the interviewers are notified.</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((i) => (
            <InterviewCard key={i._id} interview={i} canManage={canSchedule} onEdit={setDrawer} />
          ))}
        </div>
      )}
      <InterviewDrawer
        isOpen={Boolean(drawer)}
        onClose={() => setDrawer(null)}
        candidate={withRounds}
        interview={drawer?._id ? drawer : null}
      />
    </div>
  );
};

const CandidateDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { permissions: p } = useHr();
  const { data, isLoading, isError, error, refetch } = useCandidate(id);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "overview";
  const setTab = (t) => setParams(t === "overview" ? {} : { tab: t }, { replace: true });
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const remove = useDeleteCandidate();

  if (isLoading) return <Spinner />;
  if (isError || !data?.candidate) return <ErrorState error={error || "Candidate not found"} onRetry={refetch} />;
  const c = data.candidate;

  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "interviews", label: "Interviews" },
    { value: "details", label: "Details & documents" },
    { value: "offer", label: c.stage === "hired" && !c.convertedTo ? "Offer · make staff" : "Offer" },
    { value: "activity", label: "Activity" },
  ];

  return (
    <div>
      <PageHeader
        title={c.name}
        onBack={() => navigate("/hr/hiring")}
        badge={<StatusBadge status={c.stage} map={STAGE} />}
        subtitle={
          <>
            {c.job?.title || "—"}
            {c.job?.employmentType ? ` · ${EMPLOYMENT_LABELS[c.job.employmentType]}` : ""}
          </>
        }
        actions={
          <>
            {c.phone && (
              <a className={btnGhost} href={waLink(c.phone, `Hi ${c.name},`)} target="_blank" rel="noreferrer" aria-label="WhatsApp">
                <FaWhatsapp className="text-emerald-600" />
              </a>
            )}
            {c.phone && (
              <a className={btnGhost} href={`tel:${c.phone}`} aria-label="Call">
                <FiPhone />
              </a>
            )}
            {c.email && (
              <a className={btnGhost} href={`mailto:${c.email}`} aria-label="Email">
                <FiMail />
              </a>
            )}
            {p.manageCandidates && (
              <button className={btnGhost} onClick={() => setEditing(true)}>
                <FiEdit2 /> Edit
              </button>
            )}
            {p.manageCandidates && !c.convertedTo && (
              <button className={`${btnGhost} hover:text-red-600`} onClick={() => setDeleting(true)} aria-label="Delete candidate">
                <FiTrash2 />
              </button>
            )}
          </>
        }
      />

      <StageBar candidate={c} canMove={p.manageCandidates} onMove={(s) => setMoving(s)} />

      <div className="mb-4">
        <SegmentedTabs value={tab} onChange={setTab} tabs={tabs} />
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Card title="Profile">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <Info label="Phone">{c.phone}</Info>
                <Info label="Email">{c.email}</Info>
                <Info label="Location">{c.location}</Info>
                <Info label="Source">
                  {SOURCE_LABELS[c.source] || c.source}
                  {c.referredBy?.name ? ` · ${c.referredBy.name}` : ""}
                </Info>
                <Info label="Experience">{c.experienceYears != null ? `${c.experienceYears} years` : ""}</Info>
                <Info label="Notice period">{c.noticePeriodDays != null ? `${c.noticePeriodDays} days` : ""}</Info>
                <Info label="Current salary">{c.currentSalary != null ? fmtMoney(c.currentSalary) : ""}</Info>
                <Info label="Expected salary">{c.expectedSalary != null ? fmtMoney(c.expectedSalary) : ""}</Info>
                <Info label="Added">
                  {fmtDateTime(c.createdAt)}
                  {c.createdBy?.name ? ` by ${c.createdBy.name}` : ""}
                </Info>
              </div>
              {c.skills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {c.skills.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      {s}
                    </span>
                  ))}
                </div>
              )}
              {c.notes && <p className="text-sm text-slate-600 whitespace-pre-wrap mt-4">{c.notes}</p>}
            </Card>
            <Notes candidate={c} />
          </div>
          <div className="space-y-4">
            <Resume candidate={c} canEdit={p.manageCandidates} />
          </div>
        </div>
      )}

      {tab === "interviews" && <InterviewsTab candidate={c} canSchedule={p.scheduleInterviews} />}
      {tab === "details" && <DetailsTab candidate={c} canEdit={p.manageCandidates} />}
      {tab === "offer" && <OfferTab candidate={c} perms={p} />}
      {tab === "activity" && <Activity candidate={c} />}

      <CandidateDrawer isOpen={editing} onClose={() => setEditing(false)} candidate={c} />
      <StageMoveModal candidate={moving ? c : null} stage={moving} onClose={() => setMoving(null)} />
      <ConfirmModal
        isOpen={deleting}
        onClose={() => setDeleting(false)}
        title="Delete candidate?"
        message={`${c.name}, their files, notes and interviews will be deleted for good.`}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutate(c._id, { onSuccess: () => navigate("/hr/hiring") })}
      />
    </div>
  );
};

export default CandidateDetail;
