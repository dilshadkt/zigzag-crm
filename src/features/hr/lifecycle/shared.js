import { useQuery } from "@tanstack/react-query";
import apiClient from "../../../api/client";
import { hrApi } from "../api/hrApi";
import { HR_KEY, useHrWrite } from "../hooks/useHr";

export const STAGE_MAP = {
  joining: { label: "Joining", cls: "bg-blue-50 text-blue-700" },
  probation: { label: "Probation", cls: "bg-amber-50 text-amber-700" },
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700" },
  exit: { label: "Exit in progress", cls: "bg-red-50 text-red-700" },
  exited: { label: "Left", cls: "bg-slate-100 text-slate-500" },
};

export const REVIEW_TYPE_LABELS = {
  first_week: "First-week check-in",
  day30: "30-day review",
  day60: "60-day review",
  day90: "90-day review",
  probation: "Probation review",
  other: "Other review",
};

export const RATINGS = [
  ["quality", "Quality"],
  ["deadlines", "Deadlines"],
  ["attendance", "Attendance"],
  ["sop", "SOP compliance"],
  ["learning", "Learning"],
  ["teamwork", "Teamwork"],
];

export const DECISION_LABELS = {
  confirm: "Confirm",
  extend: "Extend probation",
  end: "End employment",
  continue: "Continue as is",
  certificate: "Give certificate",
  job: "Recommend for a job",
};

export const RECOMMENDATION_LABELS = {
  confirm: "Confirm",
  extend: "Extend probation",
  end: "End employment",
  certificate: "Certificate",
  job: "Job offer",
};

export const GROUP_LABELS = { before_joining: "Before joining", first_day: "First day", first_week: "First week" };
export const OWNER_LABELS = { hr: "HR", manager: "Manager", employee: "Employee" };

export const LOG_LABELS = {
  save: "Saved",
  hr_approve: "HR approved",
  verify: "Checked by Accounts",
  approve: "Management approved",
  pay: "Marked paid",
  reopen: "Reopened",
};

export const SETTLEMENT_LABELS = {
  draft: "Draft",
  hr_approved: "HR approved, waiting for Accounts",
  verified: "Checked by Accounts, waiting for management",
  approved: "Approved, to be paid",
  paid: "Paid",
};

export const useLifecycleList = () => useQuery({ queryKey: [HR_KEY, "lifecycle"], queryFn: hrApi.lifecycle });
export const useMyTeam = () => useQuery({ queryKey: [HR_KEY, "myLifecycle"], queryFn: hrApi.myLifecycle, retry: false });
export const useLifecyclePerson = (id) =>
  useQuery({ queryKey: [HR_KEY, "lifecyclePerson", id], queryFn: () => hrApi.lifecyclePerson(id), enabled: Boolean(id), retry: false });

/** One write on a person's lifecycle: `{ path, method, body }`. */
export const useLifecycleWrite = (userId, success = "Saved") =>
  useHrWrite(
    async ({ path, method = "put", body }) => (await apiClient[method](`/hr/lifecycle/${userId}${path}`, body || {})).data,
    { success }
  );
