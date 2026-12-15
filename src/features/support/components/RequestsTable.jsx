import React from "react";
import { format } from "date-fns";
import { toast } from "react-hot-toast";
import { FiLock, FiMessageSquare, FiThumbsUp } from "react-icons/fi";
import PersonBadge from "../../tickets/components/PersonBadge";
import { useSupportVote } from "../api";
import {
  ACTIVE_STATUSES,
  IMPACT_BADGE,
  STATUS_META,
  TYPE_META,
  closeReasonLabel,
  impactLabel,
  moduleLabel,
  requestNumber,
} from "../utils";
import { KIND_META } from "./Media";

const Badge = ({ className, children }) => (
  <span className={`inline-block whitespace-nowrap px-2 py-1 text-[11px] font-bold rounded-lg border ${className}`}>{children}</span>
);

const StatusBadge = ({ request }) => (
  <div>
    <Badge className={STATUS_META[request.status]?.badge}>{STATUS_META[request.status]?.label}</Badge>
    {request.status === "closed" && request.closeReason && (
      <p className="mt-1 text-[10px] text-slate-400">{closeReasonLabel(request.closeReason)}</p>
    )}
  </div>
);

/** Little icons for what is attached: screenshot, recording, voice... */
const Extras = ({ request }) => (
  <div className="mt-1 flex items-center gap-2 text-slate-400">
    {request.isPrivate && (
      <span className="flex items-center gap-0.5 text-[10px] font-semibold" title="Only the reporter and the support team can see it">
        <FiLock className="w-3 h-3" /> Private
      </span>
    )}
    {(request.fileKinds || []).map((kind) => {
      const Icon = KIND_META[kind]?.icon;
      return Icon ? <Icon key={kind} className="w-3 h-3" title={KIND_META[kind].label} /> : null;
    })}
    {request.commentCount > 0 && (
      <span className="flex items-center gap-0.5 text-[10px] font-semibold">
        <FiMessageSquare className="w-3 h-3" /> {request.commentCount}
      </span>
    )}
  </div>
);

const VoteButton = ({ request }) => {
  const vote = useSupportVote();
  const canVote = !request.isMine && ACTIVE_STATUSES.includes(request.status);
  const label = request.hasVoted ? TYPE_META[request.type].voted : TYPE_META[request.type].vote;
  return (
    <button
      type="button"
      disabled={!canVote || vote.isPending}
      title={request.isMine ? "You raised this" : canVote ? label : "Finished"}
      onClick={(e) => {
        e.stopPropagation();
        vote.mutate(request._id, { onError: (error) => toast.error(error.message) });
      }}
      className={`inline-flex items-center gap-1.5 h-8 min-w-[52px] justify-center px-2.5 rounded-xl border text-xs font-bold transition-colors ${
        request.hasVoted
          ? "bg-blue-50 text-blue-600 border-blue-200"
          : "bg-white text-slate-500 border-slate-200 hover:text-blue-600 hover:border-blue-200"
      } disabled:cursor-default`}
    >
      <FiThumbsUp className="w-3.5 h-3.5" /> {request.voteCount}
    </button>
  );
};

const RequestsTable = ({ requests, isLoading, filtered, onSelect, onReport }) => {
  if (isLoading) {
    return (
      <div className="p-6 space-y-3">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (!requests.length) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400 px-6 text-center">
        <p className="text-sm font-medium">{filtered ? "Nothing matches these filters" : "No reports yet"}</p>
        <p className="text-xs mt-1">
          {filtered
            ? "Try another filter, or clear the search."
            : "Found something broken, or have an idea for the CRM? Tell the team that builds it."}
        </p>
        {!filtered && (
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => onReport("bug")} className="h-9 px-3.5 rounded-xl bg-[#3F8CFF] text-white text-xs font-semibold hover:bg-blue-600">
              Report a bug
            </button>
            <button type="button" onClick={() => onReport("feature")} className="h-9 px-3.5 rounded-xl border border-violet-200 bg-violet-50 text-violet-600 text-xs font-semibold">
              Request a feature
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-auto h-full bg-slate-50 md:bg-transparent">
      {/* Mobile cards */}
      <div className="md:hidden p-4 space-y-3">
        {requests.map((r) => (
          <div
            key={r._id}
            onClick={() => onSelect(r)}
            className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0">
                <p className="font-bold text-slate-800 text-sm">{r.title}</p>
                <p className="text-slate-400 text-[10px] tracking-wider mt-0.5">
                  {requestNumber(r)} · {moduleLabel(r.module)}
                </p>
                <Extras request={r} />
              </div>
              <StatusBadge request={r} />
            </div>
            <div className="flex items-center justify-between mt-3 gap-2">
              <div className="flex items-center gap-1.5">
                <Badge className={TYPE_META[r.type].badge}>{TYPE_META[r.type].label}</Badge>
                <Badge className={IMPACT_BADGE[r.impact]}>{impactLabel(r.type, r.impact)}</Badge>
              </div>
              <VoteButton request={r} />
            </div>
            <div className="mt-3 pt-3 border-t border-slate-50 flex items-center justify-between text-xs gap-3">
              <PersonBadge person={r.createdBy} />
              <span className="text-[11px] font-medium text-slate-400">{r.createdAt ? format(new Date(r.createdAt), "MMM d") : "—"}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <table className="hidden md:table w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-50/80 sticky top-0 z-10 backdrop-blur-sm">
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Request</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Type</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Raised by</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Area</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Impact</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Votes</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Status</th>
            <th className="py-2.5 px-4 text-xs font-bold text-slate-500">Raised</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
          {requests.map((r) => (
            <tr key={r._id} onClick={() => onSelect(r)} className="hover:bg-slate-50/70 cursor-pointer transition-colors">
              <td className="py-3 px-4 max-w-[340px]">
                <p className="font-bold text-slate-800 truncate">{r.title}</p>
                <p className="text-slate-400 mt-0.5">{requestNumber(r)}</p>
                <Extras request={r} />
              </td>
              <td className="py-3 px-4">
                <Badge className={TYPE_META[r.type].badge}>{TYPE_META[r.type].label}</Badge>
              </td>
              <td className="py-3 px-4">
                <PersonBadge person={r.createdBy} />
              </td>
              <td className="py-3 px-4 font-medium whitespace-nowrap">{moduleLabel(r.module)}</td>
              <td className="py-3 px-4">
                <Badge className={IMPACT_BADGE[r.impact]}>{impactLabel(r.type, r.impact)}</Badge>
              </td>
              <td className="py-3 px-4">
                <VoteButton request={r} />
              </td>
              <td className="py-3 px-4">
                <StatusBadge request={r} />
              </td>
              <td className="py-3 px-4 text-slate-500 font-medium whitespace-nowrap">
                {r.createdAt ? format(new Date(r.createdAt), "MMM d") : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default RequestsTable;
