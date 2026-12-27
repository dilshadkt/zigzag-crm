import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiFileText, FiLogOut } from "react-icons/fi";
import { openHrFile } from "../api/hrApi";
import { usePersonHr } from "../hooks/useHr";
import StartExitDrawer from "./StartExitDrawer";
import ExitDrawer from "./ExitDrawer";
import { DOC_STATUS, DOC_TYPE_LABELS, EXIT_STATUS, EXIT_TYPE_LABELS, daysLabel, errorMessage, fmtDay } from "../utils";

const OPEN = ["notice", "clearance"];

/** "Leaving on <date>" for anyone who can see the profile. */
export const LeavingBadge = ({ user }) => {
  if (!user?.exit || !OPEN.includes(user.exit.status) || user.isArchived) return null;
  return (
    <span className="mt-2 inline-flex w-fit items-center rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700" data-testid="hr-leaving-badge">
      Leaving {user.exit.lastWorkingDay ? `on ${fmtDay(user.exit.lastWorkingDay)}` : "soon"}
    </span>
  );
};

const open = (url, fileName) => openHrFile(url, { fileName }).catch((e) => toast.error(errorMessage(e)));

/**
 * The HR part of an employee profile: start or open their exit, and the
 * hiring papers, internship, exit details and letters (warning letters…)
 * HR holds on them.
 */
const ProfileHr = ({ user, canView, canManageExits, isOwnProfile }) => {
  const userId = user?._id ? String(user._id) : null;
  const { data } = usePersonHr(userId, canView);
  const [starting, setStarting] = useState(false);
  const [exitId, setExitId] = useState(null);
  if (!userId || (!canView && !canManageExits)) return null;

  const exit = data?.exit || null;
  const openExit = exit && OPEN.includes(exit.status);
  const cand = data?.candidate;
  const intern = data?.internship;
  const letters = data?.letters || [];
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const canStart = canManageExits && !isOwnProfile && !user.isArchived && !openExit && !(user.exit && OPEN.includes(user.exit.status));
  const hasAnything = cand || intern || exit || canStart || letters.length;
  if (!hasAnything) return null;

  return (
    <div className="mx-5 mt-4 rounded-2xl border border-[#E4E6E8] p-3 text-sm" data-testid="hr-profile-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">HR</p>
        {canStart && (
          <button
            onClick={() => setStarting(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
            data-testid="hr-start-exit"
          >
            <FiLogOut /> Start exit
          </button>
        )}
      </div>

      {exit && (
        <button onClick={() => setExitId(exit._id)} className="mt-2 w-full rounded-xl bg-[#F4F9FD] p-2 text-left hover:bg-[#EAF2FD]">
          <p className="text-xs font-semibold text-gray-800">
            {EXIT_TYPE_LABELS[exit.type] || exit.type} · {EXIT_STATUS[exit.status]?.label || exit.status}
          </p>
          <p className="text-[11px] text-gray-500">
            Last day {fmtDay(exit.lastWorkingDay)}
            {exit.attention ? ` · ${daysLabel(exit.attention.days)}` : ""} · checklist {exit.progress.done}/{exit.progress.total}
          </p>
        </button>
      )}

      {intern && (
        <div className="mt-2">
          <p className="text-[11px] text-gray-500">Internship</p>
          <p className="text-xs text-gray-800">
            {intern.startDate ? fmtDay(intern.startDate) : "?"} → {intern.endDate ? fmtDay(intern.endDate) : "no end date"}
            {intern.convertedAt ? " · made permanent" : ""}
          </p>
          {intern.mentor && <p className="text-[11px] text-gray-500">Mentor: {intern.mentor.name}</p>}
          {!intern.convertedAt && canView && (
            <Link to="/hr/interns" className="text-[11px] font-semibold text-[#3F8CFF]">
              Manage in HR › Interns
            </Link>
          )}
        </div>
      )}

      {letters.length > 0 && (
        <div className="mt-2" data-testid="hr-profile-letters">
          <p className="text-[11px] text-gray-500">Letters from HR</p>
          <ul className="mt-1 space-y-1">
            {letters.map((l) => (
              <li key={l._id}>
                <Link to={`/hr/policies?open=${l._id}`} className="flex items-start justify-between gap-2 rounded-lg px-1 py-0.5 hover:bg-[#F4F9FD]">
                  <span className="min-w-0">
                    <span className={`block truncate text-xs ${l.kind === "warning" ? "text-red-600" : "text-gray-800"}`}>
                      {l.kindLabel}: {l.title}
                    </span>
                    <span className="block text-[10px] text-gray-500">
                      Sent {fmtDay(l.sentAt)}
                      {l.status === "archived" ? " · archived" : ""}
                      {l.comment ? " · replied" : ""}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[10px] ${(l.requiresAck === false ? l.viewedAt : l.acknowledgedAt) ? "text-emerald-600" : "text-amber-600"}`}>
                    {l.acknowledgedAt
                      ? `Acknowledged ${fmtDay(l.acknowledgedAt)}`
                      : l.viewedAt
                      ? `Viewed ${fmtDay(l.viewedAt)}${l.requiresAck === false ? "" : ", not acknowledged"}`
                      : "Not opened"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {cand && (
        <div className="mt-2">
          <p className="text-[11px] text-gray-500">
            Hired {cand.job ? `for ${cand.job}` : "through HR"}
            {cand.offer?.joiningDate ? ` · joined ${fmtDay(cand.offer.joiningDate)}` : ""}
          </p>
          <ul className="mt-1 space-y-1">
            {cand.resume && (
              <li>
                <button className="inline-flex items-center gap-1 text-xs text-[#3F8CFF] hover:underline" onClick={() => open(`/candidates/${cand._id}/resume`, cand.resume.fileName)}>
                  <FiFileText /> Resume
                </button>
              </li>
            )}
            {cand.offer?.letter && (
              <li>
                <button className="inline-flex items-center gap-1 text-xs text-[#3F8CFF] hover:underline" onClick={() => open(`/candidates/${cand._id}/offer/letter`, cand.offer.letter.fileName)}>
                  <FiFileText /> Offer letter
                </button>
              </li>
            )}
            {(cand.documents || []).map((d) => (
              <li key={d._id} className="flex items-center justify-between gap-2">
                <button className="inline-flex min-w-0 items-center gap-1 text-xs text-[#3F8CFF] hover:underline" onClick={() => open(`/candidates/${cand._id}/documents/${d._id}`, d.fileName)}>
                  <FiFileText className="shrink-0" /> <span className="truncate">{d.label || DOC_TYPE_LABELS[d.type] || d.type}</span>
                </button>
                <span className={`text-[10px] ${d.status === "verified" ? "text-emerald-600" : d.status === "rejected" ? "text-red-600" : "text-amber-600"}`}>
                  {DOC_STATUS[d.status]?.label || d.status}
                </span>
              </li>
            ))}
          </ul>
          <Link to={`/hr/candidates/${cand._id}?tab=details`} className="text-[11px] font-semibold text-[#3F8CFF]">
            Full details in HR
          </Link>
        </div>
      )}

      <StartExitDrawer
        isOpen={starting}
        onClose={() => setStarting(false)}
        employee={{ _id: userId, name, employmentType: user.employmentType }}
        defaultType={user.employmentType === "intern" ? "internship_end" : "resignation"}
        onStarted={(e) => setExitId(e._id)}
      />
      <ExitDrawer exitId={exitId} onClose={() => setExitId(null)} canManage={canManageExits} />
    </div>
  );
};

export default ProfileHr;
