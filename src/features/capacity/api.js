import { useQuery } from "@tanstack/react-query";
import apiClient from "../../api/client";
import { addDays, dayKey, daysBetween } from "./rules";

// The API answers for at most this many days at a time
const MAX_DAYS = 62;
const DAYS_AFTER = 14;

/** The days to read for work between two dates: from today on, and two weeks past the end for other dates. */
export const capacityWindow = (startKey, dueKey) => {
  const today = dayKey(new Date());
  if (!dueKey || dueKey < today) return null;
  const from = startKey && startKey > today && startKey <= dueKey ? startKey : today;
  if (daysBetween(from, dueKey) >= MAX_DAYS) return null;
  const to = addDays(dueKey, DAYS_AFTER);
  return { from, to: daysBetween(from, to) >= MAX_DAYS ? addDays(from, MAX_DAYS - 1) : to };
};

// Room per person per day: hours, open work, shoots and meetings, leave.
// People who may not see it get nothing and the forms work as before.
// excludeTaskId / excludeSubTaskId: the work being edited, not counted.
export const useCapacity = ({ userIds = [], from, to, excludeTaskId, excludeSubTaskId, enabled = true }) => {
  const ids = [...new Set(userIds.filter(Boolean).map(String))].sort();
  return useQuery({
    queryKey: ["capacity", ids.join(","), from, to, excludeTaskId || null, excludeSubTaskId || null],
    queryFn: () =>
      apiClient
        .get("/calendar/capacity", {
          params: {
            userIds: ids.join(","),
            from,
            to,
            ...(excludeTaskId ? { excludeTaskId } : {}),
            ...(excludeSubTaskId ? { excludeSubTaskId } : {}),
          },
        })
        .then((res) => new Map((res.data.people || []).map((person) => [String(person.userId), person]))),
    enabled: enabled && ids.length > 0 && Boolean(from && to),
    staleTime: 15 * 1000,
    retry: false,
  });
};
