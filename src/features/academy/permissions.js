/**
 * Academy access, mirrored from crm-api/services/academy/permissions.js.
 *
 * Actions (manageFees...) say what a role may change; tabs (viewFees...) say
 * which Academy tabs it may see. A manage action also opens its own tab.
 * Positions saved before tabs existed (no `granular`) keep "View Academy =
 * every tab" until an admin edits them.
 */

export const ACADEMY_TABS = [
  { key: "overview", flag: "viewOverview", to: "/academy", label: "Overview", via: [], desc: "Headline numbers and what needs attention. Fee, task and attendance figures only show for the tabs below." },
  { key: "students", flag: "viewStudents", to: "/academy/students", label: "Students", via: ["manageStudents"], desc: "The student list and each student's profile and courses" },
  { key: "courses", flag: "viewCourses", to: "/academy/courses", label: "Courses & Batches", via: ["manageCourses", "markAttendance"], desc: "Courses, batches, rosters and syllabus progress" },
  { key: "attendance", flag: "viewAttendance", to: "/academy/attendance", label: "Attendance", via: ["markAttendance"], desc: "Class attendance by day and month" },
  { key: "tasks", flag: "viewTasks", to: "/academy/tasks", label: "Tasks", via: ["manageTasks"], desc: "Batch tasks and student submissions" },
  { key: "fees", flag: "viewFees", to: "/academy/fees", label: "Fees", via: ["manageFees"], desc: "Fee dues, payments and fee balances, also on student pages" },
  { key: "exams", flag: "viewExams", to: "/academy/exams", label: "Exams", via: ["manageExams", "enterMarks"], desc: "Module tests, practicals and final exams, with marks and results" },
  { key: "certificates", flag: "viewCertificates", to: "/academy/certificates", label: "Certificates", via: ["issueCertificates"], desc: "Pending and issued certificates" },
  { key: "feedback", flag: "viewFeedback", to: "/academy/feedback", label: "Feedback", via: [], desc: "Students' ratings of their faculty, by faculty, batch and module" },
];

export const TAB_FLAGS = ACADEMY_TABS.map((tab) => tab.flag);

const ACTIONS = ["view", "manageStudents", "manageCourses", "manageFees", "manageTasks", "markAttendance", "issueCertificates", "manageExams", "enterMarks", "delete"];
const MANAGE_ACTIONS = ACTIONS.filter((a) => a !== "view" && a !== "delete");

/** What stored academy settings allow (same rules as the API). */
export const effectiveAcademy = (stored = {}) => {
  const s = stored || {};
  const perms = Object.fromEntries(ACTIONS.map((a) => [a, Boolean(s[a])]));
  const manages = MANAGE_ACTIONS.some((a) => perms[a]);
  if (!s.granular) {
    perms.view = perms.view || manages;
    TAB_FLAGS.forEach((flag) => {
      perms[flag] = perms.view;
    });
    return perms;
  }
  ACADEMY_TABS.forEach((tab) => {
    perms[tab.flag] = Boolean(s[tab.flag]) || tab.via.some((a) => perms[a]);
  });
  perms.view = TAB_FLAGS.some((flag) => perms[flag]);
  return perms;
};

/**
 * Turns a stored policy into a granular one with the same visible result,
 * so editing an older role starts from what it shows today.
 */
export const granularAcademy = (stored = {}) => {
  const s = stored || {};
  if (s.granular) return { ...s };
  const effective = effectiveAcademy(s);
  return { ...s, granular: true, ...Object.fromEntries(TAB_FLAGS.map((flag) => [flag, effective[flag]])) };
};

/** Keeps `view` ("can open the Academy") in step with the tabs. */
export const normalizeAcademy = (stored = {}) =>
  stored?.granular ? { ...stored, view: effectiveAcademy(stored).view } : stored;

/** Number of tabs plus actions switched on, for the Safety counters. */
export const countAcademy = (stored = {}) => {
  const effective = effectiveAcademy(stored);
  const tabs = TAB_FLAGS.filter((flag) => effective[flag]).length;
  const actions = ACTIONS.filter((a) => a !== "view" && effective[a]).length;
  return tabs + actions;
};

/** The staff student page holds fees and certificates, so those tabs open it too. */
export const canOpenStudent = (p) => Boolean(p?.viewStudents || p?.viewFees || p?.viewCertificates);
