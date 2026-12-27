import React, { useCallback, useState } from "react";
import PrimaryButton from "../shared/buttons/primaryButton";
import { useGetUnreadNotificationCount } from "../../api/hooks";
import { useNavigate } from "react-router-dom";
import Inbox from "../../features/notifications/components/Inbox";
import {
  areBrowserNotificationsEnabled,
  disableBrowserNotifications,
  enableBrowserNotifications,
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
} from "../../services/browserNotificationService";

/**
 * The bell panel: things waiting for the person pinned on top, then their
 * notifications by category (tabs) and by day, with repeats folded.
 */
const NotificationBar = ({ setNotifyMenuOpen }) => {
  const navigate = useNavigate();
  const { data: unreadData } = useGetUnreadNotificationCount();
  const unreadCount = unreadData?.count || 0;
  const close = useCallback(() => setNotifyMenuOpen(false), [setNotifyMenuOpen]);
  const [desktopPermission, setDesktopPermission] = useState(
    getBrowserNotificationPermission()
  );
  const [desktopEnabled, setDesktopEnabled] = useState(
    areBrowserNotificationsEnabled()
  );
  const [desktopBusy, setDesktopBusy] = useState(false);

  const handleToggleDesktopAlerts = async () => {
    if (!isBrowserNotificationSupported()) return;
    setDesktopBusy(true);
    try {
      if (desktopPermission === "granted" && desktopEnabled) {
        await disableBrowserNotifications();
        setDesktopEnabled(false);
        setDesktopPermission(getBrowserNotificationPermission());
      } else {
        const result = await enableBrowserNotifications();
        setDesktopPermission(result.permission);
        setDesktopEnabled(result.permission === "granted");
      }
    } finally {
      setDesktopBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 font-normal z-[1000] bg-[#2155A3]/20 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
      onClick={(e) => { if (e.target === e.currentTarget) setNotifyMenuOpen(false); }}
    >
      <div className="w-full sm:w-[420px] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[90vh] sm:h-full">
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-gray-200 rounded-full" />
        </div>

        <div className="py-3 sm:py-4 border-b border-[#E4E6E8] px-4 sm:px-5 w-full flex items-center shrink-0">
          <div className="flexBetween w-full">
            <div className="flex items-center gap-x-2.5">
              <h3 className="font-semibold text-base sm:text-lg">Notifications</h3>
              {unreadCount > 0 && (
                <span className="bg-red-500 text-white text-xs rounded-full px-2 py-0.5 font-medium">
                  {unreadCount} new
                </span>
              )}
            </div>
            <PrimaryButton
              onclick={close}
              icon={"/icons/cancel.svg"}
              className={"bg-[#F4F9FD]"}
            />
          </div>
        </div>

        <Inbox compact onNavigate={close} pageSize={30} />

        <div className="shrink-0 border-t border-[#E4E6E8] px-4 sm:px-5 py-3 space-y-2.5">
          {isBrowserNotificationSupported() && (
            <button
              type="button"
              onClick={handleToggleDesktopAlerts}
              disabled={desktopBusy || desktopPermission === "denied"}
              className="w-full flex items-center justify-between text-left text-sm text-gray-700"
            >
              <span>Desktop alerts for new leads</span>
              <span
                className={`text-xs font-medium ${
                  desktopPermission === "granted" && desktopEnabled
                    ? "text-green-600"
                    : desktopPermission === "denied"
                    ? "text-red-500"
                    : "text-blue-600"
                }`}
              >
                {desktopBusy
                  ? "..."
                  : desktopPermission === "granted" && desktopEnabled
                  ? "On"
                  : desktopPermission === "denied"
                  ? "Blocked"
                  : "Enable"}
              </span>
            </button>
          )}
          <button
            onClick={() => {
              navigate("/notifications");
              close();
            }}
            className="w-full text-center text-sm text-blue-600 hover:text-blue-800 font-medium"
          >
            Open full page
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationBar;
