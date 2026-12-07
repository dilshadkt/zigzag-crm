import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiExternalLink,
  FiFileText,
  FiImage,
  FiMessageSquare,
  FiRotateCcw,
} from "react-icons/fi";
import {
  useGetPortalReview,
  useGetPortalReviewItem,
  useSubmitPortalReviewDecision,
} from "../../../api/hooks";
import WorkPreviewThumb, {
  getWorkPreview,
} from "../../../components/shared/task/WorkPreviewThumb";

const shortDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const ANSWER = {
  approved: {
    title: "You approved this",
    box: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: FiCheckCircle,
    accent: "bg-emerald-500",
  },
  changes: {
    title: "You asked for changes",
    box: "border-amber-200 bg-amber-50 text-amber-800",
    icon: FiRotateCcw,
    accent: "bg-amber-400",
  },
};

/* ---------------------------------------------------------------- preview */

// Links such as Google Drive have no thumbnail we can load, so show a clear
// "open it" tile instead of an empty grey box.
const OpenTile = ({ preview }) => {
  const isFile = preview.kind === "file";
  const label = isFile
    ? preview.label || "File"
    : preview.fallbackLabel || preview.label || "the link";
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-3 text-center">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#3F8CFF] shadow-sm ring-1 ring-blue-100">
        {isFile ? <FiFileText className="h-4 w-4" /> : <FiExternalLink className="h-4 w-4" />}
      </span>
      <span className="text-xs font-semibold text-slate-800">
        {isFile ? `View ${label}` : "View the work"}
      </span>
      {!isFile && <span className="text-[10px] text-slate-400">on {label}</span>}
    </div>
  );
};

const Preview = ({ item, large }) => {
  const preview = useMemo(() => getWorkPreview(item.preview), [item.preview]);
  const frame = large
    ? "aspect-[16/10] md:aspect-[4/5] md:max-h-[320px]"
    : "aspect-[16/9] sm:aspect-[4/5]";

  if (!preview) {
    return (
      <div
        className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 text-slate-300 ${frame}`}
      >
        <FiImage className="h-7 w-7" />
        <span className="text-[11px] font-medium">No preview</span>
      </div>
    );
  }
  return (
    <WorkPreviewThumb
      preview={preview}
      fallback={(p) => <OpenTile preview={p} />}
      className={`w-full ${frame}`}
    />
  );
};

/* ----------------------------------------------------------------- answer */

const Spinner = () => (
  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
);

const AnswerArea = ({ item }) => {
  const mutation = useSubmitPortalReviewDecision();
  const [mode, setMode] = useState("idle"); // idle | note | changes
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const answered = item.decision;
  const showActions = item.open && (!answered || editing);
  const copy = answered ? ANSWER[answered.decision] : null;

  const reset = () => {
    setMode("idle");
    setComment("");
    setError("");
  };

  const submit = (decision) => {
    const text = comment.trim();
    if (decision === "changes" && text.length < 3) {
      setError("Please tell us what you would like changed.");
      return;
    }
    setError("");
    mutation.mutate(
      { id: item.id, decision, comment: text },
      {
        onSuccess: (data) => {
          toast.success(data?.message || "Thanks, your answer was saved");
          reset();
          setEditing(false);
        },
        onError: (err) =>
          setError(err?.response?.data?.message || "Could not save your answer. Please try again."),
      }
    );
  };

  const busy = mutation.isPending;

  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      {answered && copy && (
        <div className={`rounded-xl border px-3 py-2 ${copy.box}`}>
          <div className="flex items-start gap-2.5">
            <copy.icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">
                {copy.title}
                {answered.decidedAt ? ` · ${shortDate(answered.decidedAt)}` : ""}
              </p>
              {answered.comment && (
                <p className="mt-0.5 whitespace-pre-wrap break-words text-xs opacity-90">
                  {answered.comment}
                </p>
              )}
              {item.open && !editing && (
                <p className="mt-0.5 text-[11px] opacity-75">We have your answer and are on it.</p>
              )}
            </div>
          </div>
          {item.open && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-1.5 text-[11px] font-semibold underline underline-offset-2"
            >
              Change my answer
            </button>
          )}
        </div>
      )}

      {!item.open && (item.updating || !answered) && (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
          {item.updating
            ? "We are updating this work and will send it to you again when it is ready."
            : "This work is complete. No answer is needed."}
        </p>
      )}

      {showActions && mode === "idle" && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => submit("approved")}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60 order-2"
            >
              {busy ? <Spinner /> : <FiCheck className="h-4 w-4" />}
              Approve
            </button>
            <button
              type="button"
              onClick={() => setMode("changes")}
              disabled={busy}
              className="order-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
            >
              <FiRotateCcw className="h-4 w-4" />
              Request changes
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMode("note")}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#3F8CFF] hover:underline"
          >
            <FiMessageSquare className="h-3.5 w-3.5" />
            Add a comment with your approval
          </button>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </>
      )}

      {showActions && mode !== "idle" && (
        <div>
          <label
            htmlFor={`review-comment-${item.id}`}
            className="mb-1 block text-xs font-semibold text-slate-800"
          >
            {mode === "changes" ? "What should we change?" : "Your comment"}
            {mode === "note" && (
              <span className="ml-1.5 text-xs font-normal text-slate-400">(optional)</span>
            )}
          </label>
          <textarea
            id={`review-comment-${item.id}`}
            rows={3}
            autoFocus
            value={comment}
            onChange={(event) => {
              setComment(event.target.value);
              if (error) setError("");
            }}
            maxLength={2000}
            placeholder={
              mode === "changes"
                ? "Tell us what to fix or improve..."
                : "Anything you want to add..."
            }
            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-[#3F8CFF] focus:ring-2 focus:ring-blue-100 sm:text-sm"
          />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            <button
              type="button"
              onClick={reset}
              disabled={busy}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => submit(mode === "changes" ? "changes" : "approved")}
              disabled={busy}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors disabled:opacity-60 ${
                mode === "changes"
                  ? "bg-[#3F8CFF] hover:bg-blue-600"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {busy ? <Spinner /> : mode === "changes" ? <FiRotateCcw className="h-4 w-4" /> : <FiCheck className="h-4 w-4" />}
              {mode === "changes" ? "Send feedback" : "Approve"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------- card */

const ReviewCard = ({ item, large = false }) => {
  const accent = item.decision
    ? ANSWER[item.decision.decision].accent
    : item.open
    ? "bg-orange-400"
    : "bg-slate-200";

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
      <div className={`h-0.5 w-full ${accent}`} />
      <div
        className={`flex flex-col gap-2.5 p-3 sm:gap-3 ${
          large ? "md:flex-row md:gap-4 md:p-4" : "sm:flex-row"
        }`}
      >
        <div className={`shrink-0 ${large ? "md:w-60" : "sm:w-32 lg:w-36"}`}>
          <Preview item={item} large={large} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.workType && (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#3F8CFF]">
                {item.workType}
              </span>
            )}
            {item.open && !item.decision && (
              <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-orange-600">
                Needs your review
              </span>
            )}
            {item.open && item.decision && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Answered
              </span>
            )}
          </div>

          <h3 className="mt-1.5 break-words text-sm font-semibold leading-snug text-[#0A1629]">
            {item.title}
          </h3>
          {item.step && <p className="mt-0.5 break-words text-xs text-gray-500">{item.step}</p>}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-400">
            {item.sentAt && <span>Sent {shortDate(item.sentAt)}</span>}
            {item.dueDate && (
              <span className="inline-flex items-center gap-1">
                <FiClock className="h-3 w-3" />
                Due {shortDate(item.dueDate)}
              </span>
            )}
          </div>

          {item.workLink && (
            <a
              href={item.workLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#3F8CFF] transition-colors hover:bg-blue-100"
            >
              <FiExternalLink className="h-3.5 w-3.5" />
              Open the work
            </a>
          )}

          <AnswerArea key={`${item.id}-${item.decision?.decidedAt || ""}`} item={item} />
        </div>
      </div>
    </article>
  );
};

/* ------------------------------------------------------------------ pages */

const Section = ({ title, count, children }) => (
  <section className="flex flex-col gap-2">
    <h2 className="flex items-center gap-2 text-[13px] font-semibold text-gray-800">
      {title}
      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
        {count}
      </span>
    </h2>
    <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">{children}</div>
  </section>
);

const Skeleton = () => (
  <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
    {[0, 1].map((key) => (
      <div key={key} className="animate-pulse overflow-hidden rounded-2xl border border-slate-100 bg-white">
        <div className="h-1 bg-slate-100" />
        <div className="flex flex-col gap-2.5 p-3 sm:flex-row sm:gap-3">
          <div className="aspect-[16/10] rounded-xl bg-slate-100 sm:aspect-[4/5] sm:w-32" />
          <div className="flex-1 space-y-2.5">
            <div className="h-3 w-24 rounded bg-slate-100" />
            <div className="h-4 w-2/3 rounded bg-slate-100" />
            <div className="h-3 w-1/3 rounded bg-slate-100" />
            <div className="mt-4 h-10 rounded-xl bg-slate-100" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

const Message = ({ icon: Icon, title, text }) => (
  <div className="rounded-2xl border border-slate-100 bg-white px-6 py-10 text-center">
    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#3F8CFF]">
      <Icon className="h-5 w-5" />
    </span>
    <p className="mt-2.5 text-[13px] font-semibold text-slate-800">{title}</p>
    {text && <p className="mx-auto mt-0.5 max-w-sm text-xs text-slate-500">{text}</p>}
  </div>
);

// Opened from a shared link: just that one item.
const SingleItem = ({ itemId }) => {
  const { data, isLoading, isError, error } = useGetPortalReviewItem(itemId);
  const forbidden = error?.response?.status === 403;
  const missing = error?.response?.status === 404;

  return (
    <>
      <Link
        to="/portal/review"
        className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-blue-50 hover:text-[#3F8CFF]"
      >
        <FiArrowLeft className="h-3.5 w-3.5" />
        All items for review
      </Link>
      {isLoading ? (
        <Skeleton />
      ) : isError ? (
        <Message
          icon={FiCheckCircle}
          title={
            forbidden
              ? "Review is not enabled for this login."
              : missing
              ? "We could not find this item."
              : "Could not load this item."
          }
          text={
            missing
              ? "It may not have been sent to you yet, or the link belongs to another account."
              : undefined
          }
        />
      ) : (
        <ReviewCard item={data.item} large />
      )}
    </>
  );
};

const ReviewList = () => {
  const { data, isLoading, isError, error } = useGetPortalReview();
  const forbidden = error?.response?.status === 403;

  if (isLoading) return <Skeleton />;
  if (isError) {
    return (
      <Message
        icon={FiCheckCircle}
        title={forbidden ? "Review is not enabled for this login." : "Could not load your review items."}
        text={forbidden ? undefined : "Please refresh the page and try again."}
      />
    );
  }

  const { pending = [], reviewed = [] } = data || {};
  if (!pending.length && !reviewed.length) {
    return (
      <Message
        icon={FiCheckCircle}
        title="Nothing to review right now."
        text="When we send you new work, it will show up here."
      />
    );
  }

  return (
    <>
      {pending.length > 0 && (
        <Section title="Waiting for your review" count={pending.length}>
          {pending.map((item) => (
            <ReviewCard key={item.id} item={item} />
          ))}
        </Section>
      )}
      {reviewed.length > 0 && (
        <Section title="Recently reviewed" count={reviewed.length}>
          {reviewed.map((item) => (
            <ReviewCard key={item.id} item={item} />
          ))}
        </Section>
      )}
    </>
  );
};

const PortalReviewPage = () => {
  const { itemId } = useParams();

  return (
    <div className="h-full overflow-y-auto p-3 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
      <div className="flex flex-col gap-2.5">
        <header>
          <h1 className="text-[17px] font-bold text-gray-800">Review</h1>
          <p className="text-xs text-gray-500">
            Look at the work we sent you, then approve it or tell us what to change.
          </p>
        </header>
        {itemId ? <SingleItem itemId={itemId} /> : <ReviewList />}
      </div>
    </div>
  );
};

export default PortalReviewPage;
