import React, { useState } from "react";
import { useNavigate, useLocation, Outlet, Navigate } from "react-router-dom";
import logo from "../../../assets/icons/logo.svg";
import { useAuth } from "../../../hooks/useAuth";
import { signOutOfApp } from "../../../pwa/closeGuard";
import { useGetLeads } from "../../../features/leads/api";
import { useProjectDetails, useGetPortalReview } from "../../../api/hooks";
import ClientSidebar from "./ClientSidebar";

const ClientDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, loading } = useAuth();
  const permissions = user?.permissions || [];
  
  // Get active tab from URL path (/portal/review/<id> is still the Review tab)
  const pathParts = location.pathname.split("/").filter(Boolean);
  const activeTab =
    pathParts[1] === "review" ? "review" : pathParts[pathParts.length - 1] || "dashboard";

  // Work sent to the client that still needs their answer (sidebar badge)
  const { data: reviewData } = useGetPortalReview(permissions.includes("view_review"));
  const reviewCount = reviewData?.awaitingAnswer || 0;
  
  const projectId = user?.projectId || (typeof user?.project === "string" ? user?.project : user?.project?._id);
  const { data: currentProject, isLoading: projectLoading } = useProjectDetails(projectId);
  const branchLogins = currentProject?.customFields?.branchLogins || (typeof user?.project === "object" ? user.project.customFields?.branchLogins : null) || [];
  const legacyBranches = currentProject?.customFields?.branches || currentProject?.branches || (typeof user?.project === "object" ? (user.project.customFields?.branches || user.project.branches) : null) || [];
  const branches = branchLogins.length > 0 ? branchLogins : legacyBranches;
  const { data: followUpsData } = useGetLeads({
    project: projectId,
    isFollowUp: true,
    limit: 1,
  });

  const followUpsCount = followUpsData?.pagination?.total || 0;

  const handleSelectLead = (lead) => {
    const leadId = lead?._id || lead?.id;
    if (leadId) {
      navigate(`/portal/leads/${leadId}`);
    }
  };

  const handleDashboardNavigation = (path) => {
    if (path.startsWith('/leads')) {
      const searchParams = path.includes('?') ? path.substring(path.indexOf('?')) : '';
      const basePath = path.includes('?') ? path.substring(0, path.indexOf('?')) : path;
      
      if (basePath.startsWith('/leads/') && basePath.length > '/leads/'.length) {
        navigate(`/portal${path}`);
        return;
      }
      navigate(`/portal/leads${searchParams}`);
      return;
    }

    if (path.includes('scheduled=today')) {
      navigate("/portal/follow-ups");
    } else {
      navigate("/portal/leads");
    }
  };

  const handleLogout = () => {
    signOutOfApp("/portal/login");
  };

  // A shared link (e.g. /portal/review/<id>) opened while signed out: sign in,
  // then come straight back to it.
  if (!loading && (!isAuthenticated || !user)) {
    return (
      <Navigate
        to={`/portal/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  return (
    <div className="flex h-screen bg-[#F4F9FD] overflow-hidden">
      
      {/* Desktop Sidebar (hidden on mobile) - same design as the main app */}
      <ClientSidebar
        permissions={permissions}
        pathname={location.pathname}
        activeTab={activeTab}
        followUpsCount={followUpsCount}
        reviewCount={reviewCount}
        userName={user?.name}
        onNavigate={navigate}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative bg-[#F4F9FD]">
        {/* Mobile Header (Hidden on Desktop) */}
        <header className="sm:hidden bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between shrink-0 shadow-sm z-10">
          <div className="flex items-center gap-3">
            <div className="p-1.5 bg-blue-50 rounded-xl">
              <img src={logo} alt="Logo" className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 tracking-tight leading-none">Portal</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1 flex items-center">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1.5 animate-pulse"></span>
                {user?.name || "Client Access"}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all border border-transparent"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 overflow-hidden p-3 pb-[80px] sm:pb-3 flex flex-col gap-3">
          <div className="flex-1 bg-white rounded-2xl sm:rounded-[24px] overflow-hidden relative">
             <Outlet context={{ 
                 projectId, 
                 currentProject, 
                 branches, 
                 handleSelectLead, 
                 handleDashboardNavigation,
                 user 
             }} />
          </div>
        </main>

        {/* Mobile Bottom Navigation (Hidden on Desktop) */}
        <nav className="sm:hidden absolute bottom-0 left-0 w-full bg-white/95 backdrop-blur-sm border-t border-slate-200/60 z-50 px-2 py-2 flex justify-around items-center pb-safe shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
          {permissions.includes("view_review") && (
            <button
              onClick={() => navigate("/portal/review")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "review" ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 relative ${activeTab === "review" ? "bg-blue-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {reviewCount > 0 && <span className="absolute -top-1 -right-1 min-w-[16px] rounded-full bg-red-500 px-1 text-center text-[9px] font-bold leading-4 text-white">{reviewCount}</span>}
              </div>
              <span className="text-[10px] font-bold">Review</span>
            </button>
          )}
          {permissions.includes("view_work") && (
            <button
              onClick={() => navigate("/portal/work")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "work" ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 ${activeTab === "work" ? "bg-blue-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4l8 4-8 4-8-4 8-4zM4 12l8 4 8-4M4 16l8 4 8-4" /></svg>
              </div>
              <span className="text-[10px] font-bold">Work</span>
            </button>
          )}
          {permissions.includes("view_dashboard") && (
            <button
              onClick={() => navigate("/portal/dashboard")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "dashboard" ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 ${activeTab === "dashboard" ? "bg-blue-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
              </div>
              <span className="text-[10px] font-bold">Dashboard</span>
            </button>
          )}
          {permissions.includes("view_leads") && (
            <button
              onClick={() => navigate("/portal/leads")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "leads" || location.pathname.includes("/portal/leads/") ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 ${activeTab === "leads" ? "bg-blue-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
              </div>
              <span className="text-[10px] font-bold">Leads</span>
            </button>
          )}
          {permissions.includes("view_leads") && (
            <button
              onClick={() => navigate("/portal/follow-ups")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "follow-ups" ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 relative ${activeTab === "follow-ups" ? "bg-blue-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {followUpsCount > 0 && <span className="absolute top-1.5 right-1.5 flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-red-500 border border-white"></span></span>}
              </div>
              <span className="text-[10px] font-bold">Follow-ups</span>
            </button>
          )}
          {permissions.includes("view_insights") && (
            <button
              onClick={() => navigate("/portal/insights")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "insights" ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 ${activeTab === "insights" ? "bg-blue-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" /></svg>
              </div>
              <span className="text-[10px] font-bold">Insights</span>
            </button>
          )}
          {permissions.includes("view_sales_team") && (
            <button
              onClick={() => navigate("/portal/sales-team")}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                activeTab === "sales-team" || activeTab === "sales_team" ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className={`p-1.5 rounded-lg mb-0.5 ${activeTab === "sales-team" || activeTab === "sales_team" ? "bg-indigo-50" : ""}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
              </div>
              <span className="text-[10px] font-bold">Team</span>
            </button>
          )}
        </nav>
      </div>
    </div>
  );
};

export default ClientDashboard;
