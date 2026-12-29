import React from "react";
import { count, minutesText } from "./utils";

const KINDS = {
  calls: ["Calls", "call"],
  meetings: ["Meetings", "meeting"],
  classes: ["Classes", "class", "classes"],
  reviews: ["Reviews", "review"],
  posts: ["Posts published", "post"],
  checklist: ["Checklist", "item"],
};

/** Calls, meetings, classes and the like, as the CRM recorded them. */
const Activity = ({ activity }) =>
  activity?.length ? (
    <section data-testid="activity">
      <h4 className="text-sm font-bold text-slate-800">Also recorded in the CRM</h4>
      <ul className="mt-1 divide-y divide-slate-100">
        {activity.map((a) => (
          <li key={a.kind} className="py-1.5">
            <details>
              <summary className="cursor-pointer text-sm text-slate-700">{KINDS[a.kind]?.[0] || a.kind}: {[count(a.count, ...(KINDS[a.kind]?.slice(1) || ["item"])), a.minutes > 0 && minutesText(a.minutes)].filter(Boolean).join(", ")}</summary>
              <ul className="pl-4 pt-1 space-y-0.5 text-xs text-slate-600">
                {a.items.map((i) => <li key={i.source + i.id} className="break-words">{i.link ? <a className="hover:text-[#3F8CFF]" href={i.link} target="_blank" rel="noopener noreferrer">{i.title}</a> : i.title}</li>)}
                {a.count > a.items.length && <li>and {a.count - a.items.length} more</li>}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

export default Activity;
