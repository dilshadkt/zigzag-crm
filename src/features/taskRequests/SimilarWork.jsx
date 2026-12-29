import React from "react";
import { FiExternalLink } from "react-icons/fi";
import { btnSmall } from "../accounts/components/ui";
import { dayText, isStrong, taskPath } from "./utils";

/**
 * Existing tasks and waiting requests that may be the same work.
 * `action`: { label, onClick(match) } offered on tasks that are still open.
 * `actions`: several of them, offered on finished tasks too.
 */
const SimilarWork = ({ matches, title, text, action, actions = [], compact = false }) => {
  if (!matches?.length) return null;
  const strong = matches.some(isStrong);
  return (
    <section
      data-testid="similar-work"
      className={`rounded-xl border p-3 ${strong ? "border-amber-200 bg-amber-50/60" : "border-slate-200 bg-slate-50"}`}
    >
      <p className={`text-xs font-bold ${strong ? "text-amber-800" : "text-slate-700"}`}>
        {title || (strong ? "This looks like work that already exists" : "Is it one of these?")}
      </p>
      {text && <p className="text-xs text-slate-600 mt-0.5">{text}</p>}
      <ul className="mt-2 space-y-2">
        {matches.slice(0, compact ? 3 : 6).map((m) => (
          <li key={m._id} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <p className="text-sm font-semibold text-slate-800 break-words">{m.title}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {[m.place, m.stage && m.stage !== m.title ? `Now at ${m.stage}` : "", m.status?.replace(/-/g, " "), m.due && `due ${dayText(m.due)}`, m.people.join(", ")]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className={`text-[11px] mt-0.5 ${isStrong(m) ? "text-amber-700 font-semibold" : "text-slate-400"}`}>{m.reasons.join(", ")}</p>
            {m.type === "task" && (
              <div className="mt-2 flex flex-wrap gap-2">
                {/* A new tab, so what is being filled in is not lost */}
                <a className={btnSmall} href={taskPath(m._id, m.projectId)} target="_blank" rel="noopener noreferrer">
                  <FiExternalLink /> Open
                </a>
                {action && (action.always || !m.finished) && (
                  <button type="button" className={btnSmall} disabled={action.busy} onClick={() => action.onClick(m)}>
                    {action.label}
                  </button>
                )}
                {actions.map((a) => <button key={a.label} type="button" className={btnSmall} onClick={() => a.onClick(m)}>{a.label}</button>)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SimilarWork;
