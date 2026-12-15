import React, { useEffect, useRef, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";
import { useQuery } from "@tanstack/react-query";
import {
  FiChevronDown,
  FiCpu,
  FiLock,
  FiPaperclip,
  FiRotateCcw,
  FiSend,
  FiThumbsUp,
  FiTrash2,
  FiUnlock,
  FiX,
} from "react-icons/fi";
import PersonBadge from "../../tickets/components/PersonBadge";
import {
  supportApi,
  useDeleteSupportRequest,
  useSupportComment,
  useSupportRequest,
  useSupportVote,
  useUpdateSupportRequest,
} from "../api";
import {
  CLOSE_REASONS,
  FREQUENCIES,
  IMPACT,
  IMPACT_BADGE,
  MODULES,
  STATUS_META,
  STATUS_ORDER,
  TYPE_META,
  closeReasonLabel,
  impactLabel,
  moduleLabel,
  personName,
  requestNumber,
} from "../utils";
import { MediaView, SecureMedia } from "./Media";
import VoiceNote from "./VoiceNote";
import { RichTextEditor, RichTextView, isBlankHtml } from "./RichText";

const Badge = ({ className, children }) => (
  <span className={`inline-block whitespace-nowrap px-2 py-1 text-[11px] font-bold rounded-lg border ${className}`}>{children}</span>
);

const Section = ({ title, children }) =>
  children ? (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">{title}</p>
      <div className="text-sm text-slate-700 whitespace-pre-wrap break-words select-text">{children}</div>
    </div>
  ) : null;

const selectClass = "w-full border border-slate-200 rounded-xl p-2 text-xs text-slate-800 bg-white outline-none";

/** What the reporter's browser saw when the report was made. */
const TechDetails = ({ context }) => {
  const [open, setOpen] = useState(false);
  if (!context) return null;
  const rows = [
    ["Page", context.pageUrl],
    ["Browser", [context.browser, context.os].filter(Boolean).join(" on ")],
    ["App", [context.appVersion, context.device].filter(Boolean).join(" · ")],
    ["Screen", [context.screen, context.viewport && `window ${context.viewport}`].filter(Boolean).join(" · ")],
    ["Language / time zone", [context.language, context.timezone].filter(Boolean).join(" · ")],
    ["Connection", context.online === false ? "Offline" : "Online"],
  ];
  const errors = context.consoleErrors || [];
  const failed = context.failedRequests || [];
  const pages = context.recentPages || [];
  return (
    <div className="rounded-2xl border border-slate-100">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-2 p-3 text-left">
        <FiCpu className="w-4 h-4 text-slate-400" />
        <span className="flex-1 text-xs font-bold text-slate-700">
          Technical details
          <span className="font-medium text-slate-400">
            {" "}· {errors.length} error{errors.length === 1 ? "" : "s"} · {failed.length} failed call{failed.length === 1 ? "" : "s"}
          </span>
        </span>
        <FiChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-3 text-[11px] text-slate-600 select-text">
          <div className="grid grid-cols-[120px_1fr] gap-x-2 gap-y-1">
            {rows.map(([k, v]) => (
              <React.Fragment key={k}>
                <span className="text-slate-400">{k}</span>
                <span className="break-all">{v || "—"}</span>
              </React.Fragment>
            ))}
          </div>
          {pages.length > 0 && (
            <div>
              <p className="font-bold text-slate-500 mb-1">Pages visited before</p>
              <p className="break-all">{pages.map((p) => p.path).join(" → ")}</p>
            </div>
          )}
          {failed.length > 0 && (
            <div>
              <p className="font-bold text-slate-500 mb-1">Failed server calls</p>
              <div className="space-y-1 font-mono text-[10px]">
                {failed.map((r, i) => (
                  <p key={i} className="break-all">
                    <span className="text-slate-400">{r.at ? format(new Date(r.at), "HH:mm:ss") : ""}</span>{" "}
                    <span className="font-bold">{r.method}</span> {r.url} → <span className="text-rose-500">{r.status || "no answer"}</span> {r.message}
                  </p>
                ))}
              </div>
            </div>
          )}
          {errors.length > 0 && (
            <div>
              <p className="font-bold text-slate-500 mb-1">Errors in the app</p>
              <div className="space-y-1 font-mono text-[10px] max-h-48 overflow-auto">
                {errors.map((e, i) => (
                  <p key={i} className="break-all text-rose-500">
                    <span className="text-slate-400">{e.at ? format(new Date(e.at), "HH:mm:ss") : ""}</span> {e.message}
                  </p>
                ))}
              </div>
            </div>
          )}
          {context.userAgent && <p className="font-mono text-[10px] text-slate-400 break-all">{context.userAgent}</p>}
        </div>
      )}
    </div>
  );
};

/** Find the request a duplicate belongs to. */
const DuplicatePicker = ({ currentId, value, onChange }) => {
  const [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["support", "list", { search: q, pick: true }],
    queryFn: () => supportApi.list({ search: q }),
    enabled: q.trim().length >= 2,
  });
  const options = (data?.requests || []).filter((r) => r._id !== currentId).slice(0, 6);
  return (
    <div>
      {value ? (
        <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-2.5 py-2">
          <p className="flex-1 truncate text-xs font-semibold text-blue-700">
            {requestNumber(value)} {value.title}
          </p>
          <button type="button" onClick={() => onChange(null)} className="text-blue-400 hover:text-blue-700">
            <FiX className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find the original: number or title" className={selectClass} />
          {options.length > 0 && (
            <div className="mt-1 rounded-xl border border-slate-100 divide-y divide-slate-50 overflow-hidden">
              {options.map((r) => (
                <button key={r._id} type="button" onClick={() => onChange(r)} className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-slate-50">
                  <span className="text-slate-400">{requestNumber(r)}</span> <span className="font-semibold text-slate-700">{r.title}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** Status and classification, for the support team. */
const SupportPanel = ({ request }) => {
  const update = useUpdateSupportRequest(request._id);
  const [form, setForm] = useState(null);
  const [duplicate, setDuplicate] = useState(null);

  useEffect(() => {
    setForm({
      status: request.status,
      closeReason: request.closeReason && request.closeReason !== "withdrawn" ? request.closeReason : "wont_do",
      type: request.type,
      impact: request.impact,
      module: request.module,
      note: "",
    });
    setDuplicate(request.duplicateOf || null);
  }, [request._id, request.status, request.closeReason, request.type, request.impact, request.module, request.duplicateOf]);

  if (!form) return null;
  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const statusChanged = form.status !== request.status || (form.status === "closed" && form.closeReason !== request.closeReason);
  const changed =
    statusChanged || form.type !== request.type || form.impact !== request.impact || form.module !== request.module || form.note.trim();

  const save = () => {
    if (form.status === "closed" && form.closeReason === "duplicate" && !duplicate) {
      toast.error("Choose the original request");
      return;
    }
    const payload = { type: form.type, impact: form.impact, module: form.module };
    if (statusChanged) {
      payload.status = form.status;
      if (form.status === "closed") {
        payload.closeReason = form.closeReason;
        if (form.closeReason === "duplicate") payload.duplicateOf = duplicate._id;
      }
      if (form.note.trim()) payload.note = form.note.trim();
    }
    update.mutate(payload, {
      onSuccess: () => {
        toast.success("Saved. The reporter and voters are notified.");
        setForm((prev) => ({ ...prev, note: "" }));
      },
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-3.5 space-y-2.5">
      <p className="text-xs font-bold text-blue-700">Support team</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[11px] font-semibold text-slate-500">
          Status
          <select value={form.status} onChange={set("status")} className={`${selectClass} mt-1`}>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>
        {form.status === "closed" ? (
          <label className="text-[11px] font-semibold text-slate-500">
            Reason
            <select value={form.closeReason} onChange={set("closeReason")} className={`${selectClass} mt-1`}>
              {CLOSE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="text-[11px] font-semibold text-slate-500">
            Type
            <select value={form.type} onChange={set("type")} className={`${selectClass} mt-1`}>
              <option value="bug">Bug</option>
              <option value="feature">Feature request</option>
            </select>
          </label>
        )}
        <label className="text-[11px] font-semibold text-slate-500">
          Impact
          <select value={form.impact} onChange={set("impact")} className={`${selectClass} mt-1`}>
            {IMPACT[form.type].map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold text-slate-500">
          Area
          <select value={form.module} onChange={set("module")} className={`${selectClass} mt-1`}>
            {MODULES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {form.status === "closed" && form.closeReason === "duplicate" && (
        <DuplicatePicker currentId={request._id} value={duplicate} onChange={setDuplicate} />
      )}
      {statusChanged && (
        <textarea
          rows={2}
          value={form.note}
          onChange={set("note")}
          placeholder={form.status === "resolved" ? "What was fixed or added? (sent to the reporter)" : "Note to the reporter (optional)"}
          className={`${selectClass} resize-none`}
        />
      )}
      <button
        type="button"
        disabled={!changed || update.isPending}
        onClick={save}
        className="w-full h-9 rounded-xl bg-[#3F8CFF] text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-40"
      >
        {update.isPending ? "Saving…" : "Save"}
      </button>
    </div>
  );
};

/** Reply box: text, files and voice notes. */
const ReplyBox = ({ request }) => {
  const comment = useSupportComment(request._id);
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState([]);
  const inputRef = useRef(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  // Free the previews when the drawer closes
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const drop = (id) =>
    setFiles((prev) => {
      prev.filter((x) => x.id === id).forEach((x) => URL.revokeObjectURL(x.url));
      return prev.filter((x) => x.id !== id);
    });

  const add = (item) => {
    if (files.length >= 4) {
      toast.error("Up to 4 files in one reply");
      return;
    }
    if (item.blob.size > 50 * 1024 * 1024) {
      toast.error("That file is larger than 50 MB");
      return;
    }
    setFiles((prev) => [...prev, { ...item, id: Math.random().toString(36).slice(2), url: URL.createObjectURL(item.blob), size: item.blob.size }]);
  };

  const blank = isBlankHtml(message);

  const send = () => {
    if (comment.isPending || (blank && !files.length)) return;
    comment.mutate(
      { message: blank ? "" : message, format: "html", attachments: files },
      {
        onSuccess: () => {
          setMessage("");
          files.forEach((f) => URL.revokeObjectURL(f.url));
          setFiles([]);
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  return (
    <div className="space-y-2" onPaste={(e) => {
      const pasted = Array.from(e.clipboardData?.files || []);
      if (pasted.length) {
        e.preventDefault();
        pasted.forEach((file) => add({ blob: file, kind: file.type.startsWith("image/") ? "image" : "file", name: file.name }));
      }
    }}>
      {files.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {files.map((f) => (
            <MediaView
              key={f.id}
              url={f.url}
              kind={f.kind}
              name={f.name}
              size={f.size}
              durationSec={f.durationSec}
              compact
              actions={
                <button type="button" onClick={() => drop(f.id)} className="p-1 text-slate-400 hover:text-rose-600">
                  <FiTrash2 className="w-3.5 h-3.5" />
                </button>
              }
            />
          ))}
        </div>
      )}
      <RichTextEditor
        value={message}
        onChange={setMessage}
        onSubmit={send}
        placeholder="Write a reply, add more details, or ask a question"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:text-blue-600"
        >
          <FiPaperclip className="w-4 h-4" /> <span className="hidden sm:inline">Attach</span>
        </button>
        <VoiceNote onRecorded={add} label="Voice" />
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/*,application/pdf"
          onChange={(e) => {
            Array.from(e.target.files || []).forEach((file) => {
              const t = file.type || "";
              add({ blob: file, name: file.name, kind: t.startsWith("image/") ? "image" : t.startsWith("video/") ? "video" : t.startsWith("audio/") ? "audio" : "file" });
            });
            e.target.value = "";
          }}
        />
        <div className="flex-1" />
        <button
          type="button"
          onClick={send}
          disabled={comment.isPending || (blank && !files.length)}
          className="flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#3F8CFF] text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-40"
        >
          <FiSend className="w-3.5 h-3.5" /> {comment.isPending ? "Sending…" : "Send"}
        </button>
      </div>
    </div>
  );
};

const RequestDetailDrawer = ({ id, onClose, onOpen }) => {
  const { data, isLoading, isError, error } = useSupportRequest(id);
  const vote = useSupportVote();
  const update = useUpdateSupportRequest(id);
  const remove = useDeleteSupportRequest();
  const request = data?.request;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const act = (payload, success) =>
    update.mutate(payload, { onSuccess: () => toast.success(success), onError: (e) => toast.error(e.message) });

  const meta = request ? TYPE_META[request.type] : null;
  const frequency = request?.frequency ? FREQUENCIES.find((f) => f.value === request.frequency)?.label : "";

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-[90] backdrop-blur-sm" onClick={onClose} />
      <div className="fixed top-0 right-0 h-full w-full sm:w-[600px] bg-white z-[100] shadow-2xl flex flex-col">
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          {request ? (
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-400">{requestNumber(request)}</span>
                <Badge className={meta.badge}>{meta.label}</Badge>
                <Badge className={STATUS_META[request.status].badge}>{STATUS_META[request.status].label}</Badge>
                <Badge className={IMPACT_BADGE[request.impact]}>{impactLabel(request.type, request.impact)}</Badge>
                {request.isPrivate && (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                    <FiLock className="w-3 h-3" /> Private
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-[17px] font-bold text-slate-900 break-words select-text">{request.title}</h2>
              {request.status === "closed" && request.closeReason && (
                <p className="mt-1 text-xs text-slate-500">
                  Closed: {closeReasonLabel(request.closeReason).toLowerCase()}
                  {request.duplicateOf && (
                    <>
                      {" "}of{" "}
                      <button type="button" onClick={() => onOpen(request.duplicateOf._id)} className="font-semibold text-blue-600 hover:underline">
                        {request.duplicateOf.number} {request.duplicateOf.title}
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
          ) : (
            <div className="h-12" />
          )}
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:bg-slate-50 shrink-0" aria-label="Close">
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {isLoading && (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        )}
        {isError && <p className="p-6 text-sm text-slate-500">{error?.response?.data?.message || "This request could not be opened."}</p>}

        {request && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <PersonBadge person={request.createdBy} />
                <span>
                  {formatDistanceToNow(new Date(request.createdAt), { addSuffix: true })} · {moduleLabel(request.module)}
                  {frequency ? ` · ${frequency}` : ""}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {request.voters?.length > 0 && (
                  <div className="flex -space-x-2" title={request.voters.map(personName).join(", ")}>
                    {request.voters.slice(0, 4).map((v) => (
                      <span key={v._id} className="h-6 w-6 rounded-full border-2 border-white bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center overflow-hidden">
                        {v.profileImage ? <img src={v.profileImage} alt="" className="h-full w-full object-cover" /> : (v.firstName || "?").charAt(0)}
                      </span>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  disabled={!request.can.vote || vote.isPending}
                  onClick={() => vote.mutate(request._id, { onError: (e) => toast.error(e.message) })}
                  title={request.isMine ? "You raised this" : ""}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold ${
                    request.hasVoted ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-white text-slate-600 border-slate-200 hover:text-blue-600"
                  } disabled:cursor-default`}
                >
                  <FiThumbsUp className="w-3.5 h-3.5" />
                  {request.can.vote ? (request.hasVoted ? meta.voted : meta.vote) : "Votes"} · {request.voteCount}
                </button>
              </div>
            </div>

            <Section title={request.type === "bug" ? "What went wrong" : "What is needed"}>{request.description}</Section>
            <Section title={request.type === "bug" ? "Steps to make it happen" : "Why it is needed"}>{request.steps}</Section>
            {request.type === "bug" && <Section title="What should have happened">{request.expected}</Section>}

            {request.files.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">Attachments</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {request.files.map((f) => (
                    <SecureMedia key={f._id} requestId={request._id} file={f} />
                  ))}
                </div>
              </div>
            )}

            <TechDetails context={request.context} />

            {request.can.manage && <SupportPanel request={request} />}

            {(request.can.withdraw || request.can.reopen || request.can.delete || request.isMine) && (
              <div className="flex flex-wrap gap-2">
                {request.isMine && (
                  <button
                    type="button"
                    onClick={() => act({ isPrivate: !request.isPrivate }, request.isPrivate ? "Now visible to all staff" : "Now private")}
                    className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {request.isPrivate ? <FiUnlock className="w-3.5 h-3.5" /> : <FiLock className="w-3.5 h-3.5" />}
                    {request.isPrivate ? "Show to all staff" : "Make private"}
                  </button>
                )}
                {request.can.reopen && (
                  <button
                    type="button"
                    onClick={() => act({ status: "open" }, "Reopened. The support team is notified.")}
                    className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-700"
                  >
                    <FiRotateCcw className="w-3.5 h-3.5" /> Still happening? Reopen
                  </button>
                )}
                {request.can.withdraw && !request.can.manage && (
                  <button
                    type="button"
                    onClick={() => window.confirm("Withdraw this request? It will be closed.") && act({ status: "closed" }, "Withdrawn")}
                    className="h-8 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Withdraw
                  </button>
                )}
                {request.can.delete && (
                  <button
                    type="button"
                    onClick={() =>
                      window.confirm("Delete this request and its files for good?") &&
                      remove.mutate(request._id, {
                        onSuccess: () => {
                          toast.success("Deleted");
                          onClose();
                        },
                        onError: (e) => toast.error(e.message),
                      })
                    }
                    className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-rose-100 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <FiTrash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            )}

            {/* Activity */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">Activity</p>
              <div className="space-y-3">
                {request.comments.map((c) =>
                  c.isSystem ? (
                    <p key={c._id} className="text-[11px] text-slate-400 pl-1">
                      <span className="font-semibold text-slate-500">{personName(c.user)}</span> · {c.message} ·{" "}
                      {format(new Date(c.createdAt), "MMM d, HH:mm")}
                    </p>
                  ) : (
                    <div key={c._id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <PersonBadge person={c.user} size="h-6 w-6" />
                        <span className="text-[10px] text-slate-400 shrink-0">{format(new Date(c.createdAt), "MMM d, HH:mm")}</span>
                      </div>
                      {c.message &&
                        (c.format === "html" ? (
                          <RichTextView html={c.message} className="mt-2 text-sm text-slate-700" />
                        ) : (
                          <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap break-words select-text">{c.message}</p>
                        ))}
                      {c.files?.length > 0 && (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {c.files.map((f) => (
                            <SecureMedia key={f._id} requestId={request._id} file={f} compact />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                )}
                {!request.comments.length && <p className="text-xs text-slate-400">No replies yet.</p>}
              </div>
            </div>

            <ReplyBox request={request} />
          </div>
        )}
      </div>
    </>
  );
};

export default RequestDetailDrawer;
