import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useScheduleLink } from "../../hooks/useScheduleLink";
import { useMarkRead } from "./api";

// Work with no project opens on /tasks/:id
const taskPath = (data) => {
  if (!data?.taskId) return null;
  return data.projectId ? `/projects/${data.projectId}/${data.taskId}` : `/tasks/${data.taskId}`;
};

/** Where a notification leads. Returns a path, or null when it opens something in place. */
export function destinationOf(notification, { scheduleLink = "/calender" } = {}) {
  const data = notification?.data || {};
  switch (notification?.type) {
    case "task_assigned":
    case "task_updated":
    case "deadline_reminder":
    case "shoot_pending":
      return taskPath(data);
    case "comment":
      // Task comments carry a link that opens the comments panel on that comment
      return data.link || taskPath(data);
    case "digital_alert":
      return data.url || "/digital-dashboard?tab=radar";
    case "message":
      return data.conversationId ? `/messenger?conversation=${data.conversationId}` : "/messenger";
    case "project_update":
      return data.projectId ? `/projects/${data.projectId}` : null;
    case "project_deadline_reminder":
      return data.projectId ? `/projects/${data.projectId}/edit` : null;
    case "ticket_assigned":
    case "ticket_mentioned":
    case "ticket_comment":
      return "/tickets";
    case "meeting":
      return "/meetings";
    case "overtime_reviewed":
      return "/attendance";
    case "schedule_changed":
      // Workload rebalance: the moved work, on the calendar (or the board)
      return scheduleLink;
    case "leave_conflict":
    case "medical_document":
      return data.link || "/vacations";
    case "hr":
      // Hiring (interviews, details), exits, policies to acknowledge...
      return data.link || "/interviews";
    case "support":
      return data.link || "/support";
    case "payslip_ready":
      return data.link || "/my-payslips";
    case "expense_request":
      return data.link || "/accounts/expenses?view=requests";
    case "expense_reviewed":
      return data.link || "/my-expenses";
    case "daily_report":
      return data.link || "/daily-reports";
    case "task_request":
      return data.link || "/task-requests?view=review";
    case "task_request_reviewed":
      return data.link || "/task-requests";
    case "proposal_response":
      return data.link || null;
    default:
      return data.link || null;
  }
}

/** Click on a notification: mark it read and go where it points. */
export function useOpenNotification(onDone) {
  const navigate = useNavigate();
  const scheduleLink = useScheduleLink();
  const markRead = useMarkRead();

  return useCallback(
    (notification) => {
      if (!notification.read) markRead.mutate(notification._id);
      if (notification.type === "overtime_request") {
        // The review drawer lives in the header, on every page
        window.dispatchEvent(new CustomEvent("open-attendance-requests"));
      } else {
        const to = destinationOf(notification, { scheduleLink });
        if (to) navigate(to);
      }
      onDone?.();
    },
    [markRead, navigate, scheduleLink, onDone]
  );
}
