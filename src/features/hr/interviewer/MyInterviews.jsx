import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FiCalendar } from "react-icons/fi";
import { EmptyState, ErrorState, PageHeader, SegmentedTabs, Spinner } from "../../accounts/components/ui";
import { useInterview, useMyInterviews } from "../hooks/useHr";
import InterviewCard from "../components/InterviewCard";
import { InterviewList } from "../pages/Interviews";

/**
 * For every staff member: the interviews they sit on, and the marking form.
 * Opens from the "Interview booked" notification; needs no HR access.
 */
const MyInterviews = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scope, setScope] = useState("upcoming");
  const one = useInterview(id);
  const list = useMyInterviews(id ? undefined : { scope });

  if (id) {
    return (
      <section className="rounded-2xl bg-white h-full overflow-y-auto p-4 md:p-6">
        <PageHeader title="Interview" onBack={() => navigate("/interviews")} />
        {one.isLoading ? (
          <Spinner />
        ) : one.isError || !one.data?.interview ? (
          <ErrorState error={one.error || "Interview not found"} onRetry={one.refetch} />
        ) : (
          <div className="max-w-2xl">
            <InterviewCard interview={one.data.interview} showCandidate linkCandidate={false} startOpen />
          </div>
        )}
      </section>
    );
  }

  const rows = list.data?.interviews || [];
  return (
    <section className="rounded-2xl bg-white h-full overflow-y-auto p-4 md:p-6">
      <PageHeader title="My interviews" subtitle="Candidates you are interviewing. Mark each one after the interview." />
      <div className="mb-4">
        <SegmentedTabs
          value={scope}
          onChange={setScope}
          tabs={[
            { value: "upcoming", label: "Upcoming" },
            { value: "to_mark", label: "To mark" },
            { value: "past", label: "Past" },
          ]}
        />
      </div>
      {list.isLoading ? (
        <Spinner />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FiCalendar} title="No interviews here" />
      ) : (
        <InterviewList interviews={rows} linkCandidate={false} />
      )}
    </section>
  );
};

export default MyInterviews;
