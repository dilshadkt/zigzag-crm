import React from "react";
import { FiAlertCircle, FiLock } from "react-icons/fi";
import { ACADEMY_TABS, TAB_FLAGS, effectiveAcademy } from "../../../features/academy/permissions";

const ACTION_LABELS = {
  manageStudents: "Manage Students",
  manageCourses: "Manage Courses & Batches",
  markAttendance: "Mark Attendance",
  manageTasks: "Manage Tasks",
  manageFees: "Manage Fees",
  issueCertificates: "Issue Certificates",
  manageExams: "Manage Exams",
  enterMarks: "Enter Marks",
};

const Notice = ({ children }) => (
  <div className="flex items-start gap-2 p-3 rounded-xl border text-[11px] bg-amber-50 border-amber-100 text-amber-800">
    <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
    <span>{children}</span>
  </div>
);

/**
 * Which Academy tabs a role can see. A tab that one of the role's actions
 * works on stays ticked (and locked) while that action is on.
 */
const AcademyTabsGrid = ({ stored, hasAccess, onToggle }) => {
  const effective = effectiveAcademy(stored);
  const visible = TAB_FLAGS.filter((flag) => effective[flag]).length;
  const legacy = !stored?.granular && effective.view;

  return (
    <div className="flex flex-col gap-3">
      {legacy && (
        <Notice>
          This role still uses the older setting where <b>View Academy</b> opened every tab, so all tabs are ticked below.
          Untick the tabs it should not see, then save.
        </Notice>
      )}
      {hasAccess && visible === 0 && (
        <Notice>Academy access is on but no tab is ticked, so people in this role would only see an error. Tick at least one tab.</Notice>
      )}

      <div className={`transition-opacity ${hasAccess ? "" : "opacity-40 pointer-events-none"}`}>
        <h4 className="text-[13px] font-bold text-gray-700 tracking-tight flex items-center gap-2 mb-1 mt-2">
          Tabs they can see
          <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-500 text-[10px] uppercase">
            {visible} / {ACADEMY_TABS.length} Visible
          </span>
        </h4>
        <p className="text-[11px] text-gray-500 mb-3">
          Unticked tabs are hidden from the Academy page and their data is not sent to this role.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ACADEMY_TABS.map((tab) => {
            const checked = Boolean(effective[tab.flag]);
            const lockedBy = tab.via.filter((action) => effective[action]).map((action) => ACTION_LABELS[action]);
            const locked = lockedBy.length > 0;
            return (
              <label
                key={tab.key}
                data-testid={`academy-tab-${tab.key}`}
                className={`group flex items-start gap-3 p-3.5 rounded-xl border transition-all ${locked ? "cursor-not-allowed" : "cursor-pointer"} ${
                  checked ? "border-blue-200 bg-blue-50/30 shadow-sm shadow-blue-500/5" : "border-gray-100 bg-gray-50/30 hover:border-gray-200 hover:bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={locked}
                  onChange={() => onToggle(tab.flag)}
                  className="w-4 h-4 mt-0.5 rounded border-gray-300 text-blue-500 focus:ring-blue-500/20 disabled:opacity-60"
                />
                <span className="flex flex-col gap-1 min-w-0">
                  <span className={`text-[12px] font-bold leading-none ${checked ? "text-gray-800" : "text-gray-600"}`}>{tab.label}</span>
                  <span className="text-[11px] text-gray-400 font-medium leading-snug">{tab.desc}</span>
                  {locked && (
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-blue-600">
                      <FiLock className="w-3 h-3" /> Needed for {lockedBy.join(" and ")}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AcademyTabsGrid;
