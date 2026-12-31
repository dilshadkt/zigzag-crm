import React from "react";
import { useQuery } from "@tanstack/react-query";
import { studentApi } from "./studentClient";
import { Panel } from "./ui";
import { fmtDay } from "../utils";

const KIND = { practical: "Practical", guest: "Guest lecture", special: "Special class" };

/** The next classes of the student's batch, with any day moved or cancelled. */
const UpcomingClasses = ({ batchId }) => {
  const { data } = useQuery({ queryKey: ["student-portal", "schedule"], queryFn: studentApi.schedule });
  const batch = (data?.batches || []).find((b) => b._id === batchId);
  if (!batch || (!batch.classes.length && !batch.cancelled.length)) return null;
  const rows = [
    ...batch.classes.map((c) => ({ ...c, key: c._id })),
    ...batch.cancelled.filter((c) => !batch.classes.some((k) => k.day === c.day)).map((c) => ({ ...c, key: `x${c.day}`, off: true })),
  ]
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(0, 6);
  return (
    <Panel title="Upcoming classes">
      {(batch.timing || batch.location || batch.meetingLink) && (
        <p className="text-xs text-[#91929E] mb-3">
          {[batch.timing, batch.location].filter(Boolean).join(" · ")}
          {batch.meetingLink && (
            <a className="ml-2 font-semibold text-[#3F8CFF]" href={batch.meetingLink} target="_blank" rel="noreferrer">
              Join online
            </a>
          )}
        </p>
      )}
      <ul className="space-y-2">
        {rows.map((c) => (
          <li key={c.key} className={`rounded-2xl px-4 py-3 ${c.off ? "bg-red-50" : "bg-[#F4F9FD]"}`}>
            <p className="text-sm font-bold text-[#0A1629]">
              {fmtDay(c.day)}
              {c.off ? " · No class" : c.module ? ` · ${c.module}` : ""}
              {KIND[c.kind] ? ` · ${KIND[c.kind]}` : ""}
            </p>
            <p className="text-xs text-[#91929E] mt-0.5">{c.off ? c.reason : [c.faculty, c.topics.join(", ")].filter(Boolean).join(" · ")}</p>
            {c.movedFrom && <p className="text-xs font-semibold text-amber-700 mt-0.5">Moved from {fmtDay(c.movedFrom)}</p>}
          </li>
        ))}
      </ul>
    </Panel>
  );
};

export default UpcomingClasses;
