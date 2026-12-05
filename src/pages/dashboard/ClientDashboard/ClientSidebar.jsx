import React, { useState } from "react";
import {
  FiHome,
  FiGrid,
  FiUsers,
  FiBarChart2,
  FiClock,
  FiVolume2,
  FiTrendingUp,
  FiCalendar,
  FiUserCheck,
  FiLayers,
  FiCheckCircle,
  FiChevronsLeft,
} from "react-icons/fi";
import { TbLogout } from "react-icons/tb";
import SidebarMenuItem from "../../../components/sidebar/SidebarMenuItem";
import logo from "../../../assets/icons/logo.svg";

// Same visual shell as the main app sidebar (components/sidebar), fed with the
// client portal's permission-gated menu.
const ClientSidebar = ({
  permissions = [],
  pathname,
  activeTab,
  followUpsCount = 0,
  reviewCount = 0,
  userName,
  onNavigate,
  onLogout,
}) => {
  const [expanded, setExpanded] = useState(() => {
    try {
      return localStorage.getItem("sidebar-expanded") === "1";
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setExpanded((prev) => {
      try {
        localStorage.setItem("sidebar-expanded", prev ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !prev;
    });
  };

  const menu = [
    { title: "Overview", path: "/portal/overview", icon: FiHome, permission: "view_overview", active: activeTab === "overview" },
    { title: "Review", path: "/portal/review", icon: FiCheckCircle, permission: "view_review", active: activeTab === "review", count: reviewCount },
    { title: "Work", path: "/portal/work", icon: FiLayers, permission: "view_work", active: activeTab === "work" },
    { title: "Dashboard", path: "/portal/dashboard", icon: FiGrid, permission: "view_dashboard", active: activeTab === "dashboard" },
    { title: "Leads", path: "/portal/leads", icon: FiUsers, permission: "view_leads", active: activeTab === "leads" || pathname.includes("/portal/leads/") },
    { title: "Lead Reports", path: "/portal/lead-reports", icon: FiBarChart2, permission: "view_leads", active: activeTab === "lead-reports" },
    { title: "Follow-ups", path: "/portal/follow-ups", icon: FiClock, permission: "view_leads", active: activeTab === "follow-ups", count: followUpsCount },
    { title: "Campaigns", path: "/portal/campaigns", icon: FiVolume2, permission: "view_campaigns", active: activeTab === "campaigns" },
    { title: "Insights", path: "/portal/insights", icon: FiTrendingUp, permission: "view_insights", active: activeTab === "insights" },
    { title: "Schedule", path: "/portal/schedule", icon: FiCalendar, permission: "view_schedule", active: activeTab === "schedule" },
    { title: "Sales Team", path: "/portal/sales-team", icon: FiUserCheck, permission: "view_sales_team", active: activeTab === "sales-team" || activeTab === "sales_team" },
  ].filter((item) => permissions.includes(item.permission));

  return (
    <aside
      className={`hidden sm:block relative shrink-0 my-3 ml-3 transition-[width] duration-300 ease-in-out ${
        expanded ? "w-[240px]" : "w-[88px]"
      }`}
    >
      <section className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[24px] gap-y-10 bg-white p-3">
        <div className="flex flex-col overflow-y-auto overflow-x-hidden scrollbar-hover pl-2">
          <button
            onClick={toggleSidebar}
            title={expanded ? "Collapse sidebar" : "Expand sidebar"}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            className={`mb-2 rounded-[10px] flexStart text-[#7D8592] ${
              expanded ? "px-2 py-[10px] gap-x-3" : "w-full h-12 !justify-center"
            } hover:bg-[#ECF3FF] hover:text-[#3F8CFF] transition-colors`}
          >
            <img src={logo} alt="" className="w-7 h-7 shrink-0" />
            {expanded && (
              <>
                <span className="flex flex-col items-start leading-tight flex-1 min-w-0">
                  <span className="text-sm font-semibold text-[#0A1629]">Portal</span>
                  <span className="text-[11px] text-[#7D8592] truncate max-w-full">
                    {userName || "Client Access"}
                  </span>
                </span>
                <FiChevronsLeft className="text-lg shrink-0" />
              </>
            )}
          </button>

          <ul className="flex flex-col gap-y-1 text-[#7D8592]">
            {menu.map((item) => (
              <SidebarMenuItem
                key={item.path}
                item={item}
                isActive={item.active}
                isOpen={false}
                hasChildren={false}
                taskCount={item.count > 0 ? item.count : null}
                onToggle={() => {}}
                onNavigate={onNavigate}
                pathname={pathname}
                getTaskCount={() => null}
                collapsed={!expanded}
              />
            ))}
          </ul>
        </div>

        <button
          onClick={onLogout}
          title="Logout"
          className={`text-[#7D8592] mt-2 rounded-[10px] flexStart hover:text-[#3F8CFF] text-sm ${
            expanded ? "px-2 py-[10px] gap-x-3.5" : "w-full h-12 !justify-center"
          }`}
        >
          <TbLogout className="text-lg shrink-0" />
          {expanded && <span>Logout</span>}
        </button>
      </section>
    </aside>
  );
};

export default ClientSidebar;
