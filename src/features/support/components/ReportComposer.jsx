import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiAlertTriangle,
  FiCamera,
  FiChevronDown,
  FiEdit3,
  FiLock,
  FiMic,
  FiMonitor,
  FiPaperclip,
  FiStar,
  FiThumbsUp,
  FiTrash2,
  FiUploadCloud,
  FiX,
  FiZap,
} from "react-icons/fi";
import { useSupportReporter } from "../ReporterContext";
import { useCreateSupportRequest, useSimilarRequests, useSupportVote } from "../api";
import { canRecordScreen } from "../capture";
import { collectContext } from "../diagnostics";
import {
  FREQUENCIES,
  IMPACT,
  MAX_FILES,
  MODULES,
  STATUS_META,
  TYPE_META,
  requestNumber,
} from "../utils";
import { MediaView } from "./Media";
import VoiceNote, { useDictation } from "./VoiceNote";

const inputClass =
  "w-full border border-slate-200 rounded-xl p-2.5 text-sm text-slate-800 bg-slate-50 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400";

const Label = ({ children, hint, right }) => (
  <div className="flex items-end justify-between gap-2 mb-1.5">
    <label className="block text-xs font-semibold text-slate-500">
      {children}
      {hint && <span className="font-normal text-slate-400"> · {hint}</span>}
    </label>
    {right}
  </div>
);

/** A textarea with a "type by voice" button (where the browser supports it). */
const DictatedText = ({ value, onChange, rows = 3, placeholder }) => {
  const valueRef = useRef(value);
  valueRef.current = value;
  const { supported, listening, startDictation, stopDictation } = useDictation((text) => {
    const current = valueRef.current;
    onChange(current ? `${current}${/\s$/.test(current) ? "" : " "}${text}` : text);
  });
  return (
    <div className="relative">
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${inputClass} resize-none ${supported ? "pr-11" : ""}`}
      />
      {supported && (
        <button
          type="button"
          onClick={listening ? stopDictation : startDictation}
          title={listening ? "Stop voice typing" : "Type by voice"}
          className={`absolute right-2 bottom-2 h-7 w-7 flex items-center justify-center rounded-lg transition-colors ${
            listening ? "bg-red-500 text-white animate-pulse" : "text-slate-400 hover:bg-white hover:text-blue-600"
          }`}
        >
          <FiMic className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

const useDebounced = (value, ms) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
};

/** "Already reported?" — open requests with a similar title. */
const SimilarRequests = ({ title, type, onOpen }) => {
  const query = useDebounced(title.trim(), 450);
  const { data } = useSimilarRequests(query, type);
  const vote = useSupportVote();
  const list = data?.requests || [];
  if (!list.length) return null;
  return (
    <div className="mt-2 rounded-xl border border-amber-100 bg-amber-50/60 p-2.5">
      <p className="text-[11px] font-bold text-amber-700 mb-1.5">Already reported? Add your vote instead of a new report.</p>
      <div className="space-y-1.5">
        {list.map((r) => (
          <div key={r._id} className="flex items-center gap-2 rounded-lg bg-white border border-slate-100 px-2.5 py-2">
            <button type="button" onClick={() => onOpen(r._id)} className="min-w-0 flex-1 text-left">
              <p className="truncate text-xs font-semibold text-slate-800">{r.title}</p>
              <p className="text-[10px] text-slate-400">
                {requestNumber(r)} · {STATUS_META[r.status]?.label} · {r.voteCount} {r.voteCount === 1 ? "vote" : "votes"}
              </p>
            </button>
            {!r.isMine && (
              <button
                type="button"
                disabled={vote.isPending}
                onClick={() =>
                  vote.mutate(r._id, {
                    onSuccess: (res) => toast.success(res.hasVoted ? "Vote added" : "Vote removed"),
                    onError: (e) => toast.error(e.message),
                  })
                }
                className={`shrink-0 flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-semibold border ${
                  r.hasVoted ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-white text-slate-600 border-slate-200 hover:text-blue-600"
                }`}
              >
                <FiThumbsUp className="w-3 h-3" /> {r.hasVoted ? TYPE_META[r.type].voted : TYPE_META[r.type].vote}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const ContextPreview = ({ context }) => (
  <div className="mt-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-600 space-y-1.5">
    <p><b>Page:</b> {context.pageUrl || "—"}</p>
    <p><b>Browser:</b> {context.browser} on {context.os} ({context.device}, {context.appVersion})</p>
    <p><b>Screen:</b> {context.screen} · window {context.viewport} · {context.timezone}</p>
    <p><b>Pages before this:</b> {context.recentPages.slice(-5).map((p) => p.path).join(" → ") || "—"}</p>
    <p>
      <b>Recent errors:</b> {context.consoleErrors.length} · <b>Failed server calls:</b> {context.failedRequests.length}
    </p>
    {context.failedRequests.slice(-3).map((r, i) => (
      <p key={i} className="font-mono text-[10px] text-rose-500 truncate">
        {r.method} {r.url} → {r.status || "no answer"} {r.message}
      </p>
    ))}
    <p className="text-slate-400">No passwords, form contents or page data are included.</p>
  </div>
);

const ReportComposer = () => {
  const navigate = useNavigate();
  const {
    draft,
    origin,
    updateDraft,
    closeComposer,
    discardDraft,
    addFiles,
    addAttachment,
    removeAttachment,
    startScreenshot,
    startScreenRecording,
    openAnnotator,
  } = useSupportReporter();
  const create = useCreateSupportRequest();
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [withMic, setWithMic] = useState(true);
  const fileInputRef = useRef(null);

  const isBug = draft.type === "bug";
  const atLimit = draft.attachments.length >= MAX_FILES;
  const context = useMemo(
    () => collectContext({ pagePath: origin?.path, pageTitle: origin?.title }),
    // Read when the form opens; refreshed when the tick box is opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showContext, origin?.path]
  );

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !create.isPending && closeComposer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeComposer, create.isPending]);

  const set = (field) => (value) => updateDraft({ [field]: value });

  const onPaste = (e) => {
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length) {
      e.preventDefault();
      addFiles(files);
      toast.success(files.length === 1 ? "Pasted image added" : `${files.length} files added`);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer?.files);
  };

  const openExisting = (id) => {
    closeComposer();
    navigate(`/support?id=${id}`);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      toast.error("Add a short title");
      return;
    }
    if (!draft.description.trim() && !draft.attachments.length) {
      toast.error(isBug ? "Tell us what went wrong, or attach a screenshot or recording" : "Describe what you would like");
      return;
    }
    setProgress(0);
    try {
      const result = await create.mutateAsync({
        data: {
          type: draft.type,
          title: draft.title,
          description: draft.description,
          steps: draft.steps,
          expected: isBug ? draft.expected : "",
          frequency: isBug ? draft.frequency : "",
          impact: draft.impact,
          module: draft.module,
          isPrivate: draft.isPrivate,
          context: draft.includeContext ? collectContext({ pagePath: origin?.path, pageTitle: origin?.title }) : null,
        },
        attachments: draft.attachments,
        onProgress: setProgress,
      });
      toast.success(`Thanks! ${requestNumber(result.request)} is with the support team. You'll be notified when it changes.`, {
        duration: 5000,
      });
      discardDraft();
      navigate(`/support?id=${result.request._id}`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const typeCards = [
    { value: "bug", icon: FiAlertTriangle, title: "Something's not working", sub: "Report a bug", active: "border-rose-200 bg-rose-50 text-rose-600" },
    { value: "feature", icon: FiStar, title: "I have an idea", sub: "Request a feature", active: "border-violet-200 bg-violet-50 text-violet-600" },
  ];

  return createPortal(
    <>
      <div className="fixed inset-0 bg-black/40 z-[90] backdrop-blur-sm" onClick={() => !create.isPending && closeComposer()} />
      <div
        className="fixed top-0 right-0 h-full w-full sm:w-[560px] bg-white z-[100] shadow-2xl"
        onPaste={onPaste}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
        onDrop={onDrop}
      >
        <form onSubmit={submit} className="flex flex-col h-full">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900">Report to CRM support</h2>
              <p className="text-xs text-slate-500 mt-0.5">Bugs and ideas go straight to the team that builds the CRM.</p>
            </div>
            <button type="button" onClick={closeComposer} className="p-2 rounded-xl text-slate-400 hover:bg-slate-50" aria-label="Close (your draft is kept)">
              <FiX className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Type */}
            <div className="grid grid-cols-2 gap-2.5">
              {typeCards.map((card) => (
                <button
                  key={card.value}
                  type="button"
                  onClick={() => updateDraft({ type: card.value })}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                    draft.type === card.value ? card.active : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"
                  }`}
                >
                  <card.icon className="w-5 h-5 shrink-0" />
                  <span>
                    <span className={`block text-sm font-bold ${draft.type === card.value ? "" : "text-slate-700"}`}>{card.title}</span>
                    <span className="block text-[11px] opacity-80">{card.sub}</span>
                  </span>
                </button>
              ))}
            </div>

            {/* Title */}
            <div>
              <Label>Title</Label>
              <input
                value={draft.title}
                onChange={(e) => set("title")(e.target.value)}
                maxLength={200}
                className={inputClass}
                placeholder={isBug ? "e.g. Leads page goes blank after saving a note" : "e.g. Export the attendance report to Excel"}
                autoFocus
              />
              <SimilarRequests title={draft.title} type={draft.type} onOpen={openExisting} />
            </div>

            {/* Details */}
            <div>
              <Label hint="you can talk instead of typing">{isBug ? "What went wrong?" : "What would you like the CRM to do?"}</Label>
              <DictatedText
                value={draft.description}
                onChange={set("description")}
                rows={3}
                placeholder={isBug ? "What did you see? Any error message?" : "Describe the feature in your own words"}
              />
            </div>
            <div>
              <Label hint="optional">{isBug ? "Steps to make it happen" : "Why do you need it?"}</Label>
              <DictatedText
                value={draft.steps}
                onChange={set("steps")}
                rows={3}
                placeholder={isBug ? "1. Open Leads\n2. Click a lead and add a note\n3. Press Save" : "What would it save you? How do you do it today?"}
              />
            </div>
            {isBug && (
              <div>
                <Label hint="optional">What should have happened?</Label>
                <DictatedText value={draft.expected} onChange={set("expected")} rows={2} placeholder="The note is saved and the lead stays open" />
              </div>
            )}

            {isBug && (
              <div>
                <Label>How often?</Label>
                <div className="flex flex-wrap gap-2">
                  {FREQUENCIES.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => set("frequency")(draft.frequency === f.value ? "" : f.value)}
                      className={`h-8 px-3 rounded-xl border text-xs font-semibold ${
                        draft.frequency === f.value ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label>{isBug ? "How bad is it?" : "How important is it?"}</Label>
              <div className="grid grid-cols-2 gap-2">
                {IMPACT[draft.type].map((level) => (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => set("impact")(level.value)}
                    className={`rounded-xl border px-3 py-2 text-left ${
                      draft.impact === level.value ? "bg-blue-50 border-blue-200" : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <span className={`block text-xs font-bold ${draft.impact === level.value ? "text-blue-600" : "text-slate-700"}`}>{level.label}</span>
                    <span className="block text-[10px] text-slate-400">{level.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label right={origin?.path ? <span className="text-[10px] text-slate-400 truncate max-w-[220px]">from {origin.path}</span> : null}>
                Which part of the CRM?
              </Label>
              <select value={draft.module} onChange={(e) => set("module")(e.target.value)} className={inputClass}>
                {MODULES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Attachments */}
            <div>
              <Label hint={`${draft.attachments.length}/${MAX_FILES}`}>Show us</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={atLimit}
                  onClick={startScreenshot}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-200 disabled:opacity-40"
                >
                  <span className="h-8 w-8 shrink-0 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><FiCamera className="w-4 h-4" /></span>
                  <span>
                    <span className="block text-xs font-bold text-slate-700">Screenshot a page</span>
                    <span className="block text-[10px] text-slate-400">Then mark it up</span>
                  </span>
                </button>
                {canRecordScreen() ? (
                  <button
                    type="button"
                    disabled={atLimit}
                    onClick={() => startScreenRecording({ withMic })}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-200 disabled:opacity-40"
                  >
                    <span className="h-8 w-8 shrink-0 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center"><FiMonitor className="w-4 h-4" /></span>
                    <span>
                      <span className="block text-xs font-bold text-slate-700">Record screen</span>
                      <span className="block text-[10px] text-slate-400">Up to 3 minutes, with your voice</span>
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-200 p-3">
                    <FiMonitor className="w-4 h-4 shrink-0 text-slate-300" />
                    <span className="text-[10px] text-slate-400">On a phone, use its screen recorder, then upload the video.</span>
                  </div>
                )}
                <VoiceNote disabled={atLimit} onRecorded={addAttachment} label="Record a voice note" className="!h-auto p-3 justify-start" />
                <button
                  type="button"
                  disabled={atLimit}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-200 disabled:opacity-40"
                >
                  <span className="h-8 w-8 shrink-0 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><FiPaperclip className="w-4 h-4" /></span>
                  <span>
                    <span className="block text-xs font-bold text-slate-700">Upload files</span>
                    <span className="block text-[10px] text-slate-400">Images, videos, audio, PDF</span>
                  </span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[10px] text-slate-400">Tip: paste a screenshot with Ctrl+V, or drop files here. 50 MB a file.</p>
                {canRecordScreen() && (
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 cursor-pointer shrink-0">
                    <input type="checkbox" checked={withMic} onChange={(e) => setWithMic(e.target.checked)} className="accent-[#3F8CFF]" />
                    Record my voice with the screen
                  </label>
                )}
              </div>

              {draft.attachments.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {draft.attachments.map((a) => (
                    <MediaView
                      key={a.id}
                      url={a.url}
                      kind={a.kind}
                      name={a.name}
                      size={a.size}
                      durationSec={a.durationSec}
                      compact
                      actions={
                        <div className="flex items-center gap-0.5">
                          {(a.kind === "screenshot" || (a.kind === "image" && !/gif/.test(a.mime))) && (
                            <button type="button" onClick={() => openAnnotator(a.id)} className="p-1 rounded-md text-slate-400 hover:text-blue-600" title="Mark up">
                              <FiEdit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button type="button" onClick={() => removeAttachment(a.id)} className="p-1 rounded-md text-slate-400 hover:text-rose-600" title="Remove">
                            <FiTrash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Privacy and technical details */}
            <div className="space-y-2.5 rounded-2xl border border-slate-100 p-3.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" checked={draft.isPrivate} onChange={(e) => set("isPrivate")(e.target.checked)} className="mt-0.5 accent-[#3F8CFF]" />
                <span>
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><FiLock className="w-3 h-3" /> Only the support team can see this</span>
                  <span className="block text-[11px] text-slate-400">Tick it if your screenshots show salaries, client details or other private data.</span>
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" checked={draft.includeContext} onChange={(e) => set("includeContext")(e.target.checked)} className="mt-0.5 accent-[#3F8CFF]" />
                <span className="flex-1">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><FiZap className="w-3 h-3" /> Include technical details</span>
                  <span className="block text-[11px] text-slate-400">Browser, page and recent errors. Helps the developers find bugs much faster.</span>
                </span>
              </label>
              {draft.includeContext && (
                <div className="pl-6">
                  <button type="button" onClick={() => setShowContext((v) => !v)} className="flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                    {showContext ? "Hide" : "See"} what is sent <FiChevronDown className={`w-3 h-3 transition-transform ${showContext ? "rotate-180" : ""}`} />
                  </button>
                  {showContext && <ContextPreview context={context} />}
                </div>
              )}
            </div>
          </div>

          <div className="p-5 border-t border-slate-100 space-y-3">
            {create.isPending && (
              <div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-[#3F8CFF] transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  {progress < 1 ? `Uploading ${Math.round(progress * 100)}%…` : "Saving…"}
                </p>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={create.isPending}
                onClick={() => {
                  if (window.confirm("Throw this report away?")) discardDraft();
                }}
                className="h-10 px-4 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50 disabled:opacity-50"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={create.isPending}
                className="flex-1 h-10 rounded-xl bg-[#3F8CFF] text-white text-sm font-semibold hover:bg-blue-600 disabled:opacity-50"
              >
                {create.isPending ? "Sending…" : isBug ? "Send bug report" : "Send feature request"}
              </button>
            </div>
          </div>
        </form>

        {dragging && (
          <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/90 flex flex-col items-center justify-center text-blue-600">
            <FiUploadCloud className="w-8 h-8" />
            <p className="mt-2 text-sm font-bold">Drop files to attach them</p>
          </div>
        )}
      </div>
    </>,
    document.body
  );
};

export default ReportComposer;
