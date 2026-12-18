import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { FiAlertTriangle, FiCheckCircle, FiChevronRight, FiStar } from "react-icons/fi";
import { supportApi, useSupportDoneForMe } from "../../features/support/api";
import socketService from "../../services/socketService";

/**
 * On the dashboard: bug reports and feature requests this person raised (or
 * voted for) that the support team has marked Done. Clicking one opens it in
 * the Support page; once opened it no longer shows here.
 */
const SupportDoneNotice = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useSupportDoneForMe();
  const requests = data?.requests || [];

  // A request marked Done while the dashboard is open shows straight away
  useEffect(() => {
    const onNotification = (notification) => {
      if (notification?.type === "support") queryClient.invalidateQueries({ queryKey: ["support", "done"] });
    };
    socketService.onNewNotification(onNotification);
    return () => socketService.offNewNotification(onNotification);
  }, [queryClient]);

  if (!requests.length) return null;

  const open = (request) => {
    // Drop it at once; the server records that it was opened
    queryClient.setQueryData(["support", "done"], (old) =>
      old ? { ...old, requests: (old.requests || []).filter((r) => r._id !== request._id) } : old
    );
    supportApi.seen(request._id).catch(() => {});
    navigate(`/support?id=${request._id}`);
  };

  return (
    <section
      className="mt-3 mb-2 w-full rounded-2xl border border-emerald-200 bg-white p-3 shadow-sm sm:p-4"
      data-testid="support-done-notice"
    >
      <div className="mb-2 flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <FiCheckCircle className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-gray-800">
            {requests.length === 1 ? "Something you reported is done" : `${requests.length} things you reported are done`}
          </h2>
          <p className="text-[11px] leading-snug text-gray-500">Open it to check that it works for you.</p>
        </div>
      </div>
      <ul className="flex flex-col gap-1.5">
        {requests.map((request) => {
          const Icon = request.type === "bug" ? FiAlertTriangle : FiStar;
          return (
            <li key={request._id}>
              <button
                type="button"
                onClick={() => open(request)}
                className="flex w-full items-center gap-3 rounded-xl border border-gray-100 px-3 py-2 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/40"
              >
                <Icon className={`h-4 w-4 shrink-0 ${request.type === "bug" ? "text-rose-500" : "text-violet-500"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold text-gray-700">
                    {request.title}
                  </span>
                  <span className="block text-[11px] text-gray-400">
                    {request.number} · {request.type === "bug" ? "Bug fixed" : "Feature ready"}
                    {request.resolvedAt ? ` · ${formatDistanceToNow(new Date(request.resolvedAt), { addSuffix: true })}` : ""}
                    {request.isMine ? "" : " · you voted for this"}
                  </span>
                </span>
                <FiChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default SupportDoneNotice;
