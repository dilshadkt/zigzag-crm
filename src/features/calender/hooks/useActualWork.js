import { useMemo } from "react";
import { useGetActualWork } from "../api";

const emptyDay = () => ({ finished: 0, submitted: 0, approved: 0, sentBack: 0, items: [] });

/**
 * What was really done on each day of the month shown, for the people and
 * projects the calendar is filtered by. Counted in subtasks only, by the day it
 * happened. Returns { byDay, month }, or nulls until loaded or when disabled.
 */
export const useActualWork = ({ from, to, assignerFilter = [], projectFilter = [], enabled = true }) => {
  const { data } = useGetActualWork({ from, to, enabled });

  return useMemo(() => {
    if (!enabled || !data?.items) return { byDay: null, month: null };
    const byDay = new Map();
    const month = { finished: 0, completed: 0, approved: 0, onReview: 0, approvals: 0, sentBack: 0 };

    data.items.forEach((item) => {
      if (assignerFilter.length && !item.assignedTo.some((person) => assignerFilter.includes(person._id))) return;
      if (projectFilter.length && !projectFilter.includes(item.project?._id)) return;

      if (!byDay.has(item.date)) byDay.set(item.date, emptyDay());
      const day = byDay.get(item.date);
      day.items.push(item);
      if (item.events.submitted) day.submitted += 1;
      if (item.events.approved) {
        day.approved += 1;
        month.approvals += 1;
      }
      if (item.events.sentBack) {
        day.sentBack += 1;
        month.sentBack += 1;
      }
      if (item.finished) {
        day.finished += 1;
        month.finished += 1;
        if (item.status === "on-review") month.onReview += 1;
        else if (item.status === "completed") month.completed += 1;
        else month.approved += 1;
      }
    });

    byDay.forEach((day) => day.items.sort((a, b) => Number(b.finished) - Number(a.finished)));
    return { byDay, month };
  }, [data, enabled, assignerFilter, projectFilter]);
};
