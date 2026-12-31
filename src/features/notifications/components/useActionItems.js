import { FiAlertCircle, FiCheckSquare, FiClipboard, FiCreditCard, FiFileText, FiTarget } from "react-icons/fi";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import { useExpenseRequests } from "../../accounts/hooks/useAccounts";
import { accountsGrid } from "../../accounts/permissions";
import { useReviewRequests } from "../../taskRequests/api";
import { useWaiting } from "../../dailyReports/api";
import { useKpiWaiting } from "../../kpi/api";
import { waitingParts } from "../../kpi/ReviewReminder";
import { useIncentivesWaiting } from "../../incentives/api";
import { useMyPolicies } from "../../hr/hooks/useHr";
import { useAttention, useCanSeeAttention } from "../../../components/dashboard/attention/api";

const fmtDue = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * "Needs your action", pinned above the notifications. Built from what is
 * still open (not from notifications, which expire), so it stays until it's
 * done: policies to acknowledge, expense and task requests to decide on, daily reports, and the dashboard's attention items.
 */
export const useActionItems = (category = "all") => {
  const { user } = useAuth();
  const { hasAdminDashboardAccess } = usePermissions();
  const isStaff = Boolean(user) && user.role !== "client";
  const { data: policies } = useMyPolicies(isStaff);
  const canSeeAttention = useCanSeeAttention();
  const { data: attention } = useAttention(canSeeAttention);

  const decidesExpenses =
    isStaff && (user.role === "company-admin" || accountsGrid(user.positionDetails?.permissions?.accounts).expensesEdit);
  const { data: requests } = useExpenseRequests({ status: "pending", limit: 1 }, decidesExpenses);

  const { data: taskRequests } = useReviewRequests({ status: "pending", page: 1 }, isStaff);

  const { data: reports } = useWaiting(isStaff);

  const { data: kpi } = useKpiWaiting(isStaff);

  const { data: incentives } = useIncentivesWaiting(isStaff);

  const items = [];
  if (category === "all" || category === "hr") {
    for (const doc of (policies?.documents || []).filter((d) => d.todo)) {
      items.push({
        key: `policy-${doc._id}`,
        icon: FiFileText,
        urgent: doc.overdue,
        title: `${doc.askedAgain ? "Read again" : doc.requiresAck === false ? "Read" : "Acknowledge"}: ${doc.title}`,
        sub: [doc.kindLabel, doc.dueDate ? (doc.overdue ? `was due ${fmtDue(doc.dueDate)}` : `by ${fmtDue(doc.dueDate)}`) : ""].filter(Boolean).join(" · "),
        to: `/policies?id=${doc._id}`,
      });
    }
  }
  const toDecide = requests?.toDecideCount || 0;
  if ((category === "all" || category === "hr") && toDecide > 0) {
    items.push({
      key: "expense-requests",
      icon: FiCreditCard,
      urgent: false,
      title: `${toDecide} expense ${toDecide === 1 ? "request" : "requests"} to approve`,
      sub: "Employees waiting for an answer",
      to: "/accounts/expenses?view=requests",
    });
  }
  const kpiParts = waitingParts(kpi);
  if ((category === "all" || category === "hr") && kpiParts.length > 0) {
    const team = kpi.review.length + kpi.calibrate.length + kpi.approve.length + kpi.appeals > 0;
    items.push({
      key: "kpi",
      icon: FiTarget,
      urgent: false,
      title: `KPI: ${kpiParts.join(", ")}`,
      sub: `Monthly review of ${kpi.monthLabel}`,
      to: team ? `/my-kpi?tab=team&month=${kpi.month}` : "/my-kpi?tab=adjustments",
    });
  }
  if ((category === "all" || category === "hr") && kpi?.setupItems > 0) {
    items.push({ key: "kpi-setup", icon: FiTarget, urgent: false, title: `${kpi.setupItems} KPI setup ${kpi.setupItems === 1 ? "change" : "changes"} to approve`, sub: "Sent for approval", to: "/settings/kpi" });
  }
  if ((category === "all" || category === "hr") && incentives?.todo?.length > 0) {
    items.push({ key: "incentives", icon: FiTarget, urgent: false, title: `Incentives: ${incentives.todo.join(", ")}`, sub: "Commission and team pool", to: incentives.rulesOnly ? "/incentives?tab=rules" : "/incentives?tab=month" });
  }
  const tasksToDecide = taskRequests?.toDecide || 0;
  if ((category === "all" || category === "tasks") && tasksToDecide > 0) {
    items.push({
      key: "task-requests",
      icon: FiCheckSquare,
      urgent: false,
      title: `${tasksToDecide} task ${tasksToDecide === 1 ? "request" : "requests"} to approve`,
      sub: "Staff waiting for an answer",
      to: "/task-requests?view=review",
    });
  }
  if (reports && (category === "all" || category === "tasks")) {
    const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
    [
      reports.clarify && { key: "clarify", title: "Answer a question about your report", sub: "Your department head is waiting", to: `/daily-reports?id=${reports.clarify}` },
      reports.toSend && { key: "send", title: reports.toSend === reports.today ? "Send today's report" : "Send your last daily report", sub: "It is filled in already", to: `/daily-reports?write=${reports.toSend}` },
      reports.actions > 0 && { key: "actions", title: `${many(reports.actions, "thing", "things")} to do from daily reports`, sub: "Asked by a department head or management", to: "/daily-reports?view=actions" },
      reports.escalated > 0 && { key: "escalated", title: `${many(reports.escalated, "report needs", "reports need")} your decision`, sub: "Passed up by a department head", to: "/daily-reports?view=open&state=escalated" },
      reports.otherAsked > 0 && { key: "otherAsked", title: "Answer a question about your other work", sub: "Your reviewer is waiting", to: "/daily-reports?view=other" },
      reports.otherToReview > 0 && { key: "other", title: `${many(reports.otherToReview, "entry", "entries")} of other work to approve`, sub: "Your team gets no points for it until you decide", to: "/daily-reports?view=other" },
      reports.cashOpen > 0 && { key: "cash", title: `${many(reports.cashOpen, "collected payment", "collected payments")} to confirm`, sub: "Money staff collected on visits", to: "/daily-reports?view=other" },
      reports.myActions > 0 && { key: "myActions", title: `${many(reports.myActions, "decision", "decisions")} for you to carry out`, sub: "From a management report or meeting", to: "/daily-reports?view=actions" },
      reports.toReview > 0 && { key: "review", title: `${many(reports.toReview, "daily report", "daily reports")} to review`, sub: "Sent by your team", to: "/daily-reports?view=team" },
    ]
      .filter(Boolean)
      .forEach((item) => items.push({ icon: FiClipboard, urgent: false, ...item, key: `report-${item.key}` }));
  }
  const attentionTotal = attention?.total || 0;
  if (category === "all" && attentionTotal > 0) {
    const to = user?.role === "company-admin" ? "/" : hasAdminDashboardAccess() ? "/company-dashboard" : "/hr-dashboard";
    items.push({
      key: "attention",
      icon: FiAlertCircle,
      urgent: false,
      title: `${attentionTotal} ${attentionTotal === 1 ? "thing needs" : "things need"} your attention`,
      sub: "Leave clashes, overloads, interviews to mark… on your dashboard",
      to,
    });
  }
  return items;
};

export default useActionItems;
