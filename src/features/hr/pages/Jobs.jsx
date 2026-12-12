import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiBriefcase, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import {
  ConfirmModal,
  EmptyState,
  ErrorState,
  PageHeader,
  SegmentedTabs,
  Spinner,
  StatusBadge,
  btnPrimary,
  btnSmall,
} from "../../accounts/components/ui";
import { useHr } from "../context";
import { useDeleteJob, useJobs } from "../hooks/useHr";
import JobDrawer from "../components/JobDrawer";
import { EMPLOYMENT_LABELS, JOB_STATUS, STAGE, todayKey } from "../utils";

/** Whether an open job is on the website's careers page, and if not, why. */
const websiteNote = (job) => {
  if (job.status !== "open") return null;
  if (job.showOnWebsite === false) return { text: "Not on the website", cls: "text-slate-400" };
  if (job.division === "academy") return { text: "Academy job: not on the agency website", cls: "text-slate-400" };
  if (job.applyBy && String(job.applyBy).slice(0, 10) < todayKey()) return { text: "Apply-by date passed: off the website", cls: "text-amber-600" };
  return { text: "On the website", cls: "text-emerald-600" };
};

const Jobs = () => {
  const { permissions: p } = useHr();
  const navigate = useNavigate();
  const [status, setStatus] = useState("open,on_hold");
  const { data, isLoading, isError, error, refetch } = useJobs({ status });
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const remove = useDeleteJob();

  const jobs = data?.jobs || [];

  return (
    <div>
      <PageHeader
        title="Job openings"
        subtitle="Each opening has its own interview rounds and marking points."
        actions={
          p.manageJobs && (
            <button className={btnPrimary} onClick={() => setEditing({})}>
              <FiPlus /> New job
            </button>
          )
        }
      />
      <div className="mb-4">
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: "open,on_hold", label: "Active" },
            { value: "closed,filled", label: "Closed" },
            { value: "all", label: "All" },
          ]}
        />
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={FiBriefcase}
          title="No job openings here"
          text="Add a job opening, then add candidates to it."
          action={p.manageJobs && <button className={btnPrimary} onClick={() => setEditing({})}><FiPlus /> New job</button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {jobs.map((job) => (
            <div key={job._id} className="bg-white border border-slate-100 rounded-2xl p-4 flex flex-col" data-testid="hr-job-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-800 truncate">{job.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {EMPLOYMENT_LABELS[job.employmentType]}
                    {job.department?.name ? ` · ${job.department.name}` : ""}
                    {job.location ? ` · ${job.location}` : ""}
                  </p>
                  {websiteNote(job) && <p className={`text-[11px] mt-0.5 ${websiteNote(job).cls}`}>{websiteNote(job).text}</p>}
                </div>
                <StatusBadge status={job.status} map={JOB_STATUS} />
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {["applied", "screening", "interview", "offer", "hired"].map((s) => (
                  <span key={s} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${STAGE[s].cls}`}>
                    {STAGE[s].label} {job.stages?.[s] || 0}
                  </span>
                ))}
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <span>
                    Hired {job.progress?.hired || 0} of {job.progress?.openings || job.openings}
                  </span>
                  {job.hiringManager?.name && <span>Manager: {job.hiringManager.name}</span>}
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${Math.min(100, ((job.progress?.hired || 0) / (job.progress?.openings || 1)) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-50 flex items-center gap-2">
                <button className={btnSmall} onClick={() => navigate(`/hr/hiring?job=${job._id}`)}>
                  See candidates
                </button>
                {p.manageJobs && (
                  <>
                    <button className={btnSmall} onClick={() => setEditing(job)} aria-label="Edit job">
                      <FiEdit2 /> Edit
                    </button>
                    <button
                      className={`${btnSmall} ml-auto hover:text-red-600`}
                      onClick={() => setDeleting(job)}
                      aria-label="Delete job"
                      title={job.active || job.stages?.hired ? "Jobs with candidates can only be closed" : "Delete"}
                    >
                      <FiTrash2 />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <JobDrawer isOpen={Boolean(editing)} job={editing?._id ? editing : null} onClose={() => setEditing(null)} />
      <ConfirmModal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete job?"
        message={`"${deleting?.title}" will be deleted. A job that already has candidates can't be deleted; close it instead.`}
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutate(deleting._id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  );
};

export default Jobs;
