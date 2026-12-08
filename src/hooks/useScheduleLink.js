import { useAuth } from "./useAuth";
import { canOpenRoute } from "./useRouteAccess";

// Where a "schedule changed" notification leads: the calendar for people whose
// position may open it, otherwise the board, which everyone can open and which
// lists their own tasks.
export const scheduleLinkFor = (user) =>
  user?.role === "company-admin" || canOpenRoute(user, "/calender") ? "/calender" : "/board";

// Reads only the signed-in user, so it also works outside the router.
export const useScheduleLink = () => {
  const { user } = useAuth();
  return scheduleLinkFor(user);
};
