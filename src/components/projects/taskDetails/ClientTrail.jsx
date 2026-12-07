import React, { useState } from "react";
import {
  FiCheckCircle,
  FiChevronDown,
  FiChevronRight,
  FiExternalLink,
  FiLink,
  FiRepeat,
  FiRotateCcw,
  FiSend,
} from "react-icons/fi";
import { needsResend } from "../../../lib/clientReview";

const time = (value) => {
  const t = value ? new Date(value).getTime() : 0;
  return Number.isNaN(t) ? 0 : t;
};

const when = (value) =>
  new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const nameOf = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ");

const externalHref = (link) => (/^https?:\/\//i.test(link) ? link : `https://${link}`);

// Everything that happened between the team and the client, oldest first.
const buildTrail = (item) => {
  // Items sent before the history existed only have the latest send
  const sends = item.sentToClientHistory?.length
    ? item.sentToClientHistory
    : [{ sentAt: item.sentToClientAt, sentBy: item.sentToClientBy }];
  const firstSent = Math.min(...sends.map((s) => time(s.sentAt)));
  const afterFirstSend = (value) => time(value) > firstSent;

  const events = [
    ...sends.map((send, index) => ({
      at: send.sentAt,
      tone: "text-teal-600",
      icon: FiSend,
      title: index === 0 ? "Sent to client" : `Sent to client again (send ${index + 1})`,
      by: nameOf(send.sentBy),
      link: send.workLink,
    })),
    ...(item.clientReviewHistory || []).map((answer) => ({
      at: answer.decidedAt,
      tone: answer.decision === "approved" ? "text-emerald-600" : "text-red-600",
      icon: answer.decision === "approved" ? FiCheckCircle : FiRotateCcw,
      title: answer.decision === "approved" ? "Client approved" : "Client asked for changes",
      by: answer.decidedBy,
      note: answer.comment,
    })),
    ...(item.reworkHistory || [])
      .filter((entry) => afterFirstSend(entry.changedAt))
      .map((entry) => ({
        at: entry.changedAt,
        tone: "text-rose-600",
        icon: FiRepeat,
        title: entry.source === "client" ? "Sent back for rework (client)" : "Sent back for rework",
        by: nameOf(entry.changedBy),
        note: entry.reason,
      })),
    ...(item.workLinkHistory || [])
      .filter((entry) => afterFirstSend(entry.submittedAt))
      .map((entry) => ({
        at: entry.submittedAt,
        tone: "text-blue-600",
        icon: FiLink,
        title: "New work link added",
        by: nameOf(entry.submittedBy),
        link: entry.link,
      })),
    ...(item.activityLog || [])
      .filter((a) => a.changeType === "status_change" && a.newValue === "client-approved")
      .map((a) => ({
        at: a.createdAt,
        tone: "text-indigo-600",
        icon: FiCheckCircle,
        title: "Marked as client approved",
        by: nameOf(a.performedBy),
      })),
  ];

  return { events: events.sort((a, b) => time(a.at) - time(b.at)), sendCount: sends.length };
};

const ClientTrail = ({ item }) => {
  const [open, setOpen] = useState(false);
  if (!item?.sentToClientAt) return null;

  const { events, sendCount } = buildTrail(item);
  const Chevron = open ? FiChevronDown : FiChevronRight;

  return (
    <div className="mt-2 mb-3 rounded-r-xl border-l-2 border-teal-400 bg-teal-50/30 p-2.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-1.5 text-left text-[9px] font-bold uppercase tracking-wider text-teal-600"
      >
        <Chevron className="h-3 w-3" />
        Client history · sent {sendCount} {sendCount === 1 ? "time" : "times"}
        {needsResend(item) && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
            Update not sent yet
          </span>
        )}
      </button>

      {open && (
        <ol className="mt-2 space-y-2">
          {events.map((event, index) => (
            <li key={index} className="flex gap-2 text-xs">
              <event.icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${event.tone}`} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-700">{event.title}</p>
                {event.note && (
                  <p className="whitespace-pre-wrap break-words text-gray-600">{event.note}</p>
                )}
                {event.link && (
                  <a
                    href={externalHref(event.link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                  >
                    Open work <FiExternalLink className="h-3 w-3" />
                  </a>
                )}
                <p className="text-[9px] text-gray-400">
                  {event.by ? `${event.by} · ` : ""}
                  {when(event.at)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export default ClientTrail;
