import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { IoLogOutOutline } from "react-icons/io5";
import SidebarMenu from "../../sidebar/SidebarMenu";
import logo from "../../../assets/icons/logo.svg";
import {
  useSidebarTaskCounts,
  useGetUnreadMessageCount,
} from "../../../api/hooks";
import { useTicketCounts } from "../../../features/tickets/hooks/useTickets";

const MobileSidebar = ({
  isOpen,
  onClose,
  filteredSidebar,
  user,
  onLogout,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Get current month in YYYY-MM format for tasks count
  const getCurrentMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  };

  // Badge counts (totals only, no task payloads)
  const {
    tasksOnReview: tasksOnReviewCount,
    tasksOnPublish: tasksOnPublishCount,
    clientReview: clientReviewCount,
  } = useSidebarTaskCounts(getCurrentMonth(), !!user);
  const { data: unreadMessageCount = 0 } = useGetUnreadMessageCount();
  const { data: ticketCounts } = useTicketCounts(!!user);
  const issueCount = ticketCounts?.active || 0;

  const getTaskCount = (menuItem) => {
    if (menuItem.routeKey === "task-on-review") {
      return tasksOnReviewCount || null;
    }
    if (menuItem.routeKey === "task-on-publish") {
      return tasksOnPublishCount || null;
    }
    if (menuItem.routeKey === "client-review") {
      return clientReviewCount || null;
    }
    if (menuItem.routeKey === "messenger" && unreadMessageCount > 0) {
      return unreadMessageCount;
    }
    if (menuItem.routeKey === "tickets" && issueCount > 0) {
      return issueCount;
    }
    return null;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000]">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#2155A3]/20"
      />
      <aside
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="absolute top-0 left-0 z-[1] flex h-full w-[min(240px,85vw)] flex-col justify-between overflow-hidden bg-white p-3 shadow-2xl"
      >
        <div className="flex flex-col h-full overflow-y-auto">
          <img src={logo} alt="" className="w-10" />
          {/* Menu Items */}
          <div className="h-full overflow-y-auto mt-5">
            <SidebarMenu
              items={filteredSidebar}
              pathname={pathname}
              getTaskCount={getTaskCount}
              onNavigate={(path) => {
                onClose();
                navigate(path);
              }}
            />
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={() => {
            onClose();
            onLogout();
          }}
          className="relative text-[#7D8592] cursor-pointer px-2 py-[10px] flexStart gap-x-3.5 rounded-[10px] hover:bg-[#ECF3FF] font-semibold group"
        >
          <IoLogOutOutline className="text-lg group-hover:text-[#3F8CFF]" />
          <span className="group-hover:text-[#3F8CFF] group-hover:translate-x-1 transition-all duration-300 text-sm">
            Logout
          </span>
          <span className="absolute hidden group-hover:block -right-2.5 h-full w-1 bg-[#3F8CFF]"></span>
        </button>
      </aside>
    </div>
  );
};

export default MobileSidebar;
