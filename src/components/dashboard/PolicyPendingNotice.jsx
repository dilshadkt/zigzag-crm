import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FiChevronRight, FiFileText } from "react-icons/fi";
import { MY_POLICIES_KEY, useMyPolicies } from "../../features/hr/hooks/useHr";
import { fmtDay } from "../../features/hr/utils";
import socketService from "../../services/socketService";

/**
 * On the dashboard: HR policies and notices this person still has to read and
 * acknowledge. Gone once they're all acknowledged.
 */
const PolicyPendingNotice = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useMyPolicies();
  const pending = (data?.documents || []).filter((d) => d.asked && d.status !== "acknowledged");

  // A policy published while the dashboard is open shows straight away
  useEffect(() => {
    const onNotification = (notification) => {
      if (notification?.type === "hr" && String(notification?.data?.link || "").startsWith("/policies")) {
        queryClient.invalidateQueries({ queryKey: MY_POLICIES_KEY });
      }
    };
    socketService.onNewNotification(onNotification);
    return () => socketService.offNewNotification(onNotification);
  }, [queryClient]);

  if (!pending.length) return null;
  const overdue = pending.filter((d) => d.overdue).length;
  const shown = pending.slice(0, 4);

  return (
    <section className={`mt-3 mb-2 w-full rounded-2xl border bg-white p-3 shadow-sm sm:p-4 ${overdue ? "border-red-200" : "border-blue-200"}`} data-testid="policy-pending-notice">
      <div className="mb-2 flex items-center gap-2.5">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${overdue ? "bg-red-50 text-red-500" : "bg-blue-50 text-[#3F8CFF]"}`}>
          <FiFileText className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-gray-800">
            {pending.length === 1 ? "1 policy or notice to acknowledge" : `${pending.length} policies or notices to acknowledge`}
          </h2>
          <p className="text-[11px] leading-snug text-gray-500">
            {overdue ? `${overdue} overdue. ` : ""}Read each one and tap Acknowledge.
          </p>
        </div>
        {pending.length > shown.length && (
          <button type="button" className="text-[11px] font-semibold text-[#3F8CFF] hover:underline" onClick={() => navigate("/policies")}>
            See all
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-1.5">
        {shown.map((doc) => (
          <li key={doc._id}>
            <button
              type="button"
              onClick={() => navigate(`/policies?id=${doc._id}`)}
              className="flex w-full items-center gap-3 rounded-xl border border-gray-100 px-3 py-2 text-left transition-colors hover:border-blue-200 hover:bg-blue-50/40"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-gray-700">{doc.title}</span>
                <span className="block text-[11px] text-gray-400">
                  {doc.kindLabel}
                  {doc.askedAgain ? " · updated, read it again" : ""}
                  {doc.dueDate ? ` · ${doc.overdue ? "was due" : "by"} ${fmtDay(doc.dueDate)}` : ""}
                </span>
              </span>
              {doc.overdue && <span className="shrink-0 rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">Overdue</span>}
              <FiChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default PolicyPendingNotice;
