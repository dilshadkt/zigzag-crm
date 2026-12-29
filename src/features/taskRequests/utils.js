import { useEffect, useState } from "react";

export const KINDS = [
  { value: "individual", label: "My own work", hint: "Only you work on it" },
  { value: "workflow", label: "Needs other people", hint: "Several stages, e.g. content, design, publishing" },
  { value: "contribution", label: "Part of an existing task", hint: "The task is there, your part is not" },
];
export const kindLabel = (kind) => KINDS.find((k) => k.value === kind)?.label || kind;

export const REQUEST_STATUS = {
  pending: { label: "Waiting", cls: "bg-amber-50 text-amber-700" },
  approving: { label: "Being approved", cls: "bg-amber-50 text-amber-700" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
  linked: { label: "Already had a task", cls: "bg-blue-50 text-blue-700" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700" },
  withdrawn: { label: "Withdrawn", cls: "bg-slate-100 text-slate-600" },
};

export const PRIORITIES = ["Low", "Medium", "High"];
export const isStrong = (match) => match.level === "exact" || match.level === "close";
export const taskPath = (id, projectId) => (projectId ? `/projects/${projectId}/${id}` : `/tasks/${id}`);
export const personName = (user) => `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
export const idOf = (value) => (value ? String(value._id || value) : "");

/** "2026-12-29" as "29 Dec", whatever the time zone. */
export const dayText = (key) =>
  key ? new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }) : "";

export const minutesText = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
};

/** `value` once it has stopped changing for a moment. */
export const useSettled = (value, delay = 500) => {
  const [settled, setSettled] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(JSON.parse(key ?? "null")), delay);
    return () => clearTimeout(timer);
  }, [key, delay]);
  return settled;
};
