import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { TbLogout } from "react-icons/tb";
import { FiLifeBuoy } from "react-icons/fi";
import { assetPath } from "../../utils/assetPath";

// Support opens the list of CRM bug reports and feature requests (/support),
// where people raise new ones, vote and follow them.
const SupportSection = ({ handleLogout, collapsed = false }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const onSupport = pathname.startsWith("/support");

  return (
    <div className="flex flex-col ">
      {!collapsed && (
        <div className="h-[95px] mt-3 justify-center  w-full flex items-end bg-[#F4F9FD] relative rounded-[24px] p-4">
          <button
            type="button"
            onClick={() => navigate("/support")}
            className={`flexCenter gap-x-2 rounded-[14px] cursor-pointer text-white w-fit px-5 py-2 text-sm font-medium ${
              onSupport ? "bg-[#2f74db]" : "bg-[#3F8CFF]"
            }`}
          >
            <img src={assetPath("icons/chat.svg")} alt="" loading="lazy" className="w-4" />
            <span>Support</span>
          </button>
          <img src="/image/support.svg" alt="" loading="lazy" className="absolute w-22 -top-10" />
        </div>
      )}
      {collapsed && (
        <button
          type="button"
          onClick={() => navigate("/support")}
          title="Support: report a bug or request a feature"
          className={`mt-2 rounded-[10px] w-full h-12 flexCenter text-sm ${onSupport ? "text-[#3F8CFF]" : "text-[#7D8592] hover:text-[#3F8CFF]"}`}
        >
          <FiLifeBuoy className="text-lg shrink-0" />
        </button>
      )}
      <button
        onClick={handleLogout}
        className={`text-[#7D8592] mt-2 rounded-[10px] flexStart hover:text-[#3F8CFF] text-sm ${collapsed ? "w-full h-12 !justify-center" : "px-2 py-[10px] gap-x-3.5"}`}
      >
        <TbLogout className="text-lg shrink-0" />
        {!collapsed && <span>Logout</span>}
      </button>
    </div>
  );
};

export default SupportSection;
