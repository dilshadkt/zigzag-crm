import React, { useMemo, useState } from "react";
import { FiCalendar } from "react-icons/fi";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useInterviews, useMyInterviews } from "../hooks/useHr";
import InterviewCard from "../components/InterviewCard";
import InterviewDrawer from "../components/InterviewDrawer";

const dayLabel = (value) =>
  new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });

/** Interviews grouped under a heading per day. */
export const InterviewList = ({ interviews, canManage, onEdit, linkCandidate = true }) => {
  const groups = useMemo(() => {
    const out = [];
    interviews.forEach((i) => {
      const label = dayLabel(i.scheduledAt);
      const last = out[out.length - 1];
      if (last && last.label === label) last.items.push(i);
      else out.push({ label, items: [i] });
    });
    return out;
  }, [interviews]);
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.label}>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">{g.label}</h3>
          <div className="grid gap-3 lg:grid-cols-2">
            {g.items.map((i) => (
              <InterviewCard key={i._id} interview={i} canManage={canManage} onEdit={onEdit} showCandidate linkCandidate={linkCandidate} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

const Interviews = () => {
  const { permissions: p } = useHr();
  const [scope, setScope] = useState("upcoming");
  const mine = scope.startsWith("mine");
  const all = useInterviews(mine ? undefined : { scope });
  const my = useMyInterviews(mine ? { scope: scope === "mine_to_mark" ? "to_mark" : "upcoming" } : undefined);
  const q = mine ? my : all;
  const [editing, setEditing] = useState(null);
  const list = q.data?.interviews || [];

  return (
    <div>
      <PageHeader title="Interviews" subtitle="Book interviews from a candidate's page. Interviewers mark candidates from 1 to 5." />
      <div className="mb-4">
        <SegmentedTabs
          value={scope}
          onChange={setScope}
          tabs={[
            { value: "upcoming", label: "Upcoming" },
            { value: "to_mark", label: "Marks pending" },
            { value: "past", label: "Past" },
            { value: "mine", label: "I'm interviewing" },
            { value: "mine_to_mark", label: "I need to mark" },
          ]}
        />
      </div>
      {q.isLoading ? (
        <Spinner />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : list.length === 0 ? (
        <EmptyState icon={FiCalendar} title="No interviews here" text="Open a candidate and choose Book interview." />
      ) : (
        <InterviewList interviews={list} canManage={p.scheduleInterviews} onEdit={setEditing} />
      )}
      <InterviewDrawer
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        interview={editing}
        candidate={editing ? { ...editing.candidate, job: editing.job } : null}
      />
    </div>
  );
};

export default Interviews;
