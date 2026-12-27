import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiCheckCircle, FiChevronRight, FiEye, FiFileText, FiLock, FiPaperclip } from "react-icons/fi";
import { Drawer, EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { MY_POLICIES_KEY, useAcknowledgePolicy, useMyPolicies, useMyPolicy } from "../hooks/useHr";
import { KIND_CHIP, fmtDateTime, fmtDay } from "../utils";
import PolicyContent from "./PolicyContent";

const KindChip = ({ kind, label }) => (
  <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${KIND_CHIP[kind] || KIND_CHIP.policy}`}>
    {label}
  </span>
);

const dueText = (doc) => {
  if (!doc.dueDate) return "";
  return doc.overdue ? `Was due ${fmtDay(doc.dueDate)}` : `${doc.requiresAck === false ? "Read" : "Acknowledge"} by ${fmtDay(doc.dueDate)}`;
};

/** One document to read, with the acknowledge box at the bottom. */
const Reader = ({ id, onClose }) => {
  const { data, isLoading, isError, error, refetch } = useMyPolicy(id);
  const ack = useAcknowledgePolicy();
  const [agreed, setAgreed] = useState(false);
  const [reply, setReply] = useState("");
  const doc = data?.document;

  useEffect(() => {
    setAgreed(false);
    setReply("");
  }, [id, doc?.version]);

  const queryClient = useQueryClient();
  const needsAck = doc?.asked && doc.requiresAck !== false && doc.status !== "acknowledged";
  const readOnly = doc?.requiresAck === false;

  // Opening it is recorded as viewed: refresh the list (and the counts) so a
  // document that needs no acknowledgement moves out of "To do"
  const viewedStamp = doc?.asked ? `${doc._id}|${doc.version}` : "";
  useEffect(() => {
    if (viewedStamp) queryClient.invalidateQueries({ queryKey: MY_POLICIES_KEY, exact: true });
  }, [viewedStamp, queryClient]);

  return (
    <Drawer
      isOpen={Boolean(id)}
      onClose={onClose}
      width="max-w-3xl"
      title={doc?.title || "Document"}
      subtitle={
        doc
          ? [doc.kindLabel, doc.versionAt ? `Shared ${fmtDay(doc.versionAt)}` : "", doc.version > 1 ? `Version ${doc.version}` : "", dueText(doc)].filter(Boolean).join(" · ")
          : ""
      }
      footer={
        doc &&
        (needsAck ? (
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1 space-y-2">
            {doc.personal && (
              <textarea
                className={`${inputCls} !text-[13px]`}
                rows={2}
                maxLength={2000}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Your reply to HR (optional), e.g. your explanation"
                data-testid="policy-reply-input"
              />
            )}
            <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                data-testid="policy-agree"
              />
              <span>
                {doc.personal
                  ? `I confirm I have received and read this ${doc.kindLabel.toLowerCase()}.`
                  : `I have read and understood this ${doc.kindLabel.toLowerCase()}.`}
              </span>
            </label>
            </div>
            <button
              className={btnPrimary}
              disabled={!agreed || ack.isPending}
              onClick={() => ack.mutate({ id: doc._id, comment: reply.trim() })}
              data-testid="policy-acknowledge"
            >
              <FiCheckCircle /> {ack.isPending ? "Saving…" : "Acknowledge"}
            </button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-2">
            <p className="text-sm text-slate-600">
              {doc.status === "acknowledged" ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600" data-testid="policy-acknowledged">
                  <FiCheckCircle /> You acknowledged this on {fmtDateTime(doc.acknowledgedAt)}
                  {doc.version > 1 ? ` (version ${doc.version})` : ""}
                </span>
              ) : readOnly && doc.asked ? (
                <span className="inline-flex items-center gap-1.5 text-slate-500" data-testid="policy-read-only">
                  <FiEye /> For your information. No acknowledgement needed.
                </span>
              ) : (
                <span className="text-slate-500">You're not asked to acknowledge this one.</span>
              )}
            </p>
            <button className={btnGhost} onClick={onClose}>
              Close
            </button>
          </div>
        ))
      }
    >
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : doc ? (
        <div className="space-y-4">
          {doc.confidential && !doc.personal && (
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <FiLock className="mt-0.5 shrink-0" /> Confidential: please don&apos;t share it.
            </p>
          )}
          {doc.personal && (
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <FiLock className="mt-0.5 shrink-0" /> This letter is only for you.
              {doc.requiresAck !== false && " Acknowledging it confirms you received it; it doesn't mean you agree."}
            </p>
          )}
          {doc.myComment && (
            <p className="rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs text-slate-600 whitespace-pre-wrap">
              <span className="font-semibold">Your reply: </span>
              {doc.myComment}
            </p>
          )}
          {doc.askedAgain && needsAck && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <FiAlertCircle className="mt-0.5 shrink-0" /> This was updated after you last acknowledged it. Please read it again.
            </p>
          )}
          <PolicyContent body={doc.body} file={doc.file} fileUrl={`/my/policies/${doc._id}/file`} version={doc.version} />
        </div>
      ) : null}
    </Drawer>
  );
};

const Row = ({ doc, onOpen }) => (
  <li>
    <button
      type="button"
      onClick={() => onOpen(doc._id)}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 text-left transition-colors hover:border-blue-200 hover:bg-blue-50/30"
      data-testid="my-policy-row"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          doc.asked && !doc.todo ? "bg-emerald-50 text-emerald-600" : doc.overdue ? "bg-red-50 text-red-500" : "bg-blue-50 text-[#3F8CFF]"
        }`}
      >
        {doc.status === "acknowledged" ? <FiCheckCircle /> : doc.asked && !doc.todo ? <FiEye /> : <FiFileText />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-slate-800">{doc.title}</span>
          <KindChip kind={doc.kind} label={doc.kindLabel} />
          {doc.file && <FiPaperclip className="shrink-0 text-slate-300" title="Has a file" />}
          {doc.confidential && <FiLock className="shrink-0 text-slate-300" title={doc.personal ? "Only for you" : "Confidential"} />}
        </span>
        <span className="block text-[11px] text-slate-400">
          {doc.status === "acknowledged"
            ? `Acknowledged ${fmtDay(doc.acknowledgedAt)}`
            : doc.asked && !doc.todo
            ? `Read ${fmtDay(doc.viewedAt)}`
            : !doc.asked
            ? `Shared ${fmtDay(doc.versionAt)} · for other teams`
            : [
                doc.askedAgain ? `Updated to version ${doc.version}: read it again` : `Shared ${fmtDay(doc.versionAt)}`,
                doc.requiresAck === false ? "Just to read" : "",
                dueText(doc),
              ]
                .filter(Boolean)
                .join(" · ")}
        </span>
      </span>
      {doc.overdue && <span className="shrink-0 rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">Overdue</span>}
      <FiChevronRight className="shrink-0 text-slate-300" />
    </button>
  </li>
);

/**
 * Every staff member: the documents HR shared with them (policies, SOPs,
 * notices, letters…). The ones they still have to open or acknowledge come first.
 */
const MyPolicies = () => {
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch } = useMyPolicies();
  const docs = data?.documents || [];
  const toAck = docs.filter((d) => d.todo);
  const done = docs.filter((d) => !d.todo);
  const [tab, setTab] = useState("todo");
  const openId = params.get("id");
  const setOpen = (id) => setParams(id ? { id } : {}, { replace: true });

  // Nothing left to do: show what was already acknowledged
  useEffect(() => {
    if (!isLoading && !toAck.length && done.length) setTab("done");
  }, [isLoading, toAck.length, done.length]);

  const list = tab === "todo" ? toAck : done;

  return (
    <section className="flex flex-col rounded-2xl overflow-hidden h-full bg-white">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#FAFCFE]">
        <PageHeader title="Policies & letters" subtitle="Policies, SOPs, notices and letters from HR. Read each one, and acknowledge it when asked." />
        <div className="mb-4">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "todo", label: "To do", count: toAck.length },
              { value: "done", label: "Done & others", count: done.length },
            ]}
          />
        </div>
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={tab === "todo" ? FiCheckCircle : FiFileText}
            title={tab === "todo" ? "You're all caught up" : "Nothing here yet"}
            text={tab === "todo" ? "There's nothing waiting for you to read or acknowledge." : "Documents you've read or acknowledged will show here."}
          />
        ) : (
          <ul className="flex max-w-3xl flex-col gap-2">
            {list.map((doc) => (
              <Row key={doc._id} doc={doc} onOpen={setOpen} />
            ))}
          </ul>
        )}
      </div>
      <Reader id={openId} onClose={() => setOpen(null)} />
    </section>
  );
};

export default MyPolicies;
