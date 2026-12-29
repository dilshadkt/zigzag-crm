import React, { useState } from "react";
import { FiChevronLeft, FiChevronRight, FiUsers } from "react-icons/fi";
import { Card, ConfirmModal, EmptyState, ErrorState, Spinner, StatCard, StatusBadge, btnSmall, inputCls } from "../accounts/components/ui";
import { useFinishDepartment, useTeamDay } from "./api";
import { PERSON_STATE, REPORT_STATUS, addDays, count, fullDay, stamp } from "./utils";

const Person = ({ person, onOpen }) => {
  const r = person.report;
  const line = r
    ? [`${r.counts?.done || 0} done`, `${(r.counts?.pending || 0) + (r.counts?.rework || 0)} unfinished`, r.counts?.moved > 0 && `${r.counts.moved} moved`, r.counts?.repeated > 0 && `${r.counts.repeated} repeated`].filter(Boolean).join(" · ")
    : person.position;
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-800 truncate">{person.name}</span>
        <span className="block text-xs text-slate-500 truncate">{line}</span>
      </span>
      {r?.open > 0 && <span className="text-xs font-semibold text-amber-700 whitespace-nowrap">{r.open} to decide</span>}
      <span className="flex flex-wrap justify-end gap-1">
        {(!r || person.state === "late") && <StatusBadge status={person.state} map={PERSON_STATE} />}
        {r && <StatusBadge status={r.shown} map={REPORT_STATUS} />}
      </span>
    </>
  );
  return (
    <li>
      {r ? (
        <button type="button" className="w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-xl hover:bg-slate-50" onClick={() => onOpen(r._id)}>{body}</button>
      ) : (
        <div className="flex items-center gap-3 px-3 py-2.5">{body}</div>
      )}
    </li>
  );
};

/** One day, department by department: who sent a report and what needs a decision. */
const TeamDay = ({ day, onDay, onOpen }) => {
  const { data, isLoading, isError, error, refetch } = useTeamDay(day);
  const finish = useFinishDepartment();
  const [closing, setClosing] = useState(null);
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const t = data.totals;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className={btnSmall} aria-label="Day before" onClick={() => onDay(addDays(data.day, -1))}><FiChevronLeft /></button>
        <input type="date" aria-label="Day" className={`${inputCls} !w-auto`} max={data.today} value={data.day} onChange={(e) => e.target.value && onDay(e.target.value)} />
        <button className={btnSmall} aria-label="Day after" disabled={data.day >= data.today} onClick={() => onDay(addDays(data.day, 1))}><FiChevronRight /></button>
        <span className="text-sm text-slate-600">{fullDay(data.day)}{data.offDay ? " · day off" : ""}</span>
      </div>
      {!data.startDay || data.day < data.startDay ? <p className="text-xs text-slate-500">Reports started {data.startDay ? `on ${fullDay(data.startDay)}` : "today"}. Days before that have none.</p> : null}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Reports sent" value={`${t.sent} of ${t.sent + t.missing + t.working}`} sub={t.late > 0 ? `${t.late} late` : t.working > 0 ? `${t.working} still working` : ""} />
        <StatCard label="Not sent" value={t.missing} tone={t.missing ? "bad" : "default"} sub="Worked, no report" />
        <StatCard label="To decide" value={t.open} tone={t.open ? "warn" : "default"} sub={t.escalated > 0 ? `${t.escalated} with management` : "Unfinished tasks"} />
        <StatCard label="Repeated" value={t.repeated} tone={t.repeated ? "bad" : "default"} sub="Unfinished on 3 days or more" />
      </div>
      {data.departments.length === 0 && <EmptyState icon={FiUsers} title="Nobody to show" />}
      {data.departments.map((d) => (
        <Card
          key={d._id || "none"}
          padded={false}
          title={d.name}
          subtitle={[`${d.totals.sent} of ${d.totals.sent + d.totals.missing + d.totals.working} sent`, d.head && `Head: ${d.head}${d.headAway ? " (on leave, management covers)" : ""}`, d.summary && `Finished by ${d.summary.senderName}, ${stamp(d.summary.sentAt)}`].filter(Boolean).join(" · ")}
          actions={d._id && d.totals.sent > 0 ? <button className={btnSmall} onClick={() => setClosing(d)}>{d.summary ? "Finish again" : "Finish the day"}</button> : null}
        >
          {d.summary?.note && <p className="px-5 pt-1 text-xs text-slate-600 break-words">Note: {d.summary.note}</p>}
          <ul className="p-2">{d.people.map((p) => <Person key={p._id} person={p} onOpen={onOpen} />)}</ul>
        </Card>
      ))}
      <ConfirmModal
        isOpen={Boolean(closing)}
        onClose={() => setClosing(null)}
        title={`Finish the day for ${closing?.name || ""}?`}
        message={
          closing
            ? [
                "Reports with nothing left to decide are marked as reviewed, and management gets the summary.",
                closing.totals.open + closing.totals.clarify > 0 && `${count(closing.totals.open + closing.totals.clarify, "unfinished task")} without a decision will stay in your list.`,
                closing.totals.missing > 0 && `${count(closing.totals.missing, "report")} not sent yet.`,
              ].filter(Boolean).join(" ")
            : ""
        }
        reasonLabel="Note for management"
        confirmLabel="Finish the day"
        busy={finish.isPending}
        onConfirm={(note) => finish.mutateAsync({ id: closing._id, day: data.day, note }).then(() => setClosing(null)).catch(() => {})}
      />
    </div>
  );
};

export default TeamDay;
