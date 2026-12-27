import { FiAlertCircle, FiFileText } from "react-icons/fi";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import { useMyPolicies } from "../../hr/hooks/useHr";
import { useAttention, useCanSeeAttention } from "../../../components/dashboard/attention/api";

const fmtDue = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * "Needs your action", pinned above the notifications. Built from what is
 * still open (not from notifications, which expire), so it stays until it's
 * done: policies to acknowledge, and the dashboard's attention items.
 */
export const useActionItems = (category = "all") => {
  const { user } = useAuth();
  const { hasAdminDashboardAccess } = usePermissions();
  const isStaff = Boolean(user) && user.role !== "client";
  const { data: policies } = useMyPolicies(isStaff);
  const canSeeAttention = useCanSeeAttention();
  const { data: attention } = useAttention(canSeeAttention);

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
