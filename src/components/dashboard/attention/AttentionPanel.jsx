import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FiAlertTriangle, FiAward, FiCalendar, FiCheckSquare, FiChevronDown, FiChevronUp, FiClipboard, FiFileText, FiLogOut, FiRotateCcw, FiShuffle, FiUserMinus, FiUserPlus, FiUserX, FiUsers, FiX } from "react-icons/fi";
import { useAttention, useCanSeeAttention } from "./api";
import { formatHoursShort } from "../../../utils/workHours";
import RebalancePanel from "../../../features/calender/components/rebalance/RebalancePanel";
import LeaveCoverPanel from "../../../features/vacations/components/LeaveCoverPanel";
import MonthPlannerPanel from "../../../features/monthPlanner/MonthPlannerPanel";
import HandoverPanel from "../../../features/handover/HandoverPanel";
import MedicalReviewWindow from "../../../features/vacations/components/MedicalReviewWindow";
import ExitDrawer from "../../../features/hr/components/ExitDrawer";
import TeamGapWindow from "../../../features/projectTeam/TeamGapWindow";

// "Needs your attention" on the dashboard: each row says what is wrong and
// opens the tool that fixes it, here on the dashboard.

const SHOWN = 4; // rows before "Show all"

const dayLabel = (key) =>
  key ? new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "";
const rangeLabel = (from, to) => (from === to ? dayLabel(from) : `${dayLabel(from)} to ${dayLabel(to)}`);
const monthLabel = (month) => new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const firstName = (name) => String(name || "").split(" ")[0];

const TONE = {
  red: { dot: "bg-red-500", icon: "bg-red-50 text-red-600", button: "bg-red-600 hover:bg-red-700 text-white" },
  amber: { dot: "bg-amber-500", icon: "bg-amber-50 text-amber-600", button: "bg-amber-600 hover:bg-amber-700 text-white" },
  indigo: { dot: "bg-indigo-500", icon: "bg-indigo-50 text-indigo-600", button: "bg-indigo-600 hover:bg-indigo-700 text-white" },
};

const isoDay = (value) => (value ? new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "");
const inDays = (days) => (days === 0 ? "today" : days > 0 ? `in ${plural(days, "day")}` : `${plural(-days, "day")} ago`);

// HR items open a page; the rest open a window in place
const LINKS = {
  scorecard_pending: (i) => `/interviews/${i.interviewId}`,
  details_submitted: (i) => `/hr/candidates/${i.candidateId}?tab=details`,
  internship_ending: () => "/hr/interns",
};

const describe = (item) => {
  if (item.kind === "exit_due") {
    return {
      tone: item.level === "soon" ? "amber" : "red",
      Icon: FiLogOut,
      title:
        item.days < 0
          ? `${item.name}'s last working day was ${dayLabel(isoDay(item.lastWorkingDay))}`
          : `${item.name}'s last working day is ${item.days === 0 ? "today" : dayLabel(isoDay(item.lastWorkingDay))}`,
      detail: "Finish the exit checklist and hand over their work, then remove them from the CRM",
      action: "Open exit",
      ActionIcon: FiLogOut,
    };
  }
  if (item.kind === "scorecard_pending") {
    return {
      tone: "amber",
      Icon: FiClipboard,
      title: `Give your marks for ${item.candidate}${item.roundName ? ` · ${item.roundName}` : ""}`,
      detail: `Interview on ${dayLabel(isoDay(item.scheduledAt))}${item.job ? ` for ${item.job}` : ""}`,
      action: "Give marks",
      ActionIcon: FiClipboard,
    };
  }
  if (item.kind === "details_submitted") {
    return {
      tone: "indigo",
      Icon: FiCheckSquare,
      title: `${item.name} sent their details and documents`,
      detail: `${item.job ? `${item.job} · ` : ""}check them or ask for changes`,
      action: "Check details",
      ActionIcon: FiCheckSquare,
    };
  }
  if (item.kind === "internship_ending") {
    return {
      tone: item.daysLeft < 0 ? "red" : "amber",
      Icon: FiAward,
      title: `${item.name}'s internship ${item.daysLeft < 0 ? "ended" : "ends"} ${inDays(item.daysLeft)}`,
      detail: "Make them permanent, extend the internship, or end it",
      action: "Decide",
      ActionIcon: FiAward,
    };
  }
  if (item.kind === "medical_document") {
    const leave = `sick leave ${rangeLabel(item.startKey, item.endKey)} (${plural(item.days, "day")})`;
    if (item.docState === "submitted") {
      return {
        tone: "amber",
        Icon: FiFileText,
        title: `${item.name} sent a medical document for ${leave}`,
        detail: "Check it, then approve the leave or ask for another document",
        action: "Check document",
        ActionIcon: FiFileText,
      };
    }
    return {
      tone: "indigo",
      Icon: FiFileText,
      title: `${item.name}'s ${leave} is waiting for a medical document`,
      detail:
        item.docState === "rejected"
          ? "You asked for another document · it can be approved once a new one is uploaded"
          : "It can be approved once they upload one, or you upload it for them",
      action: "Open",
      ActionIcon: FiFileText,
    };
  }
  if (item.kind === "former_employee") {
    const parts = [];
    if (item.rules) parts.push(`${plural(item.rules, "recurring task")} still created for them`);
    if (item.subTasks) parts.push(`${plural(item.subTasks, "open task")}${item.firstDue ? ` (first due ${dayLabel(item.firstDue)})` : ""}`);
    if (item.tasks) parts.push(`listed on ${plural(item.tasks, "main task")}`);
    if (item.flowStages) parts.push(`named in ${plural(item.flowStages, "flow stage")}`);
    if (item.checklists) parts.push(plural(item.checklists, "checklist item"));
    return {
      tone: "red",
      Icon: FiUserMinus,
      title: item.deleted
        ? "A deleted employee still has work assigned"
        : `${item.name} has left the company but still has work assigned`,
      detail: parts.join(" · "),
      action: "Hand over",
      ActionIcon: FiUsers,
    };
  }
  if (item.kind === "team_gap") {
    return {
      tone: "red",
      Icon: FiUserPlus,
      title: `${item.name} has work in ${item.projectName} but is not in its team`,
      detail: `${plural(item.total, "open item")}${item.firstDue ? ` · first due ${dayLabel(isoDay(item.firstDue))}` : ""}`,
      action: "Fix",
      ActionIcon: FiUserPlus,
    };
  }
  if (item.kind === "leave_clash") {
    const pending = item.leaveStatus === "pending";
    return {
      tone: "red",
      Icon: FiUserX,
      title: `${item.name} ${pending ? "asked for" : "is on"} ${item.leaveType === "sick_leave" ? "sick leave" : "leave"} ${rangeLabel(item.startKey, item.endKey)}${item.isHalfDay ? " (half day)" : ""}`,
      detail: `${plural(item.tasks, "task")} due then still ${item.tasks === 1 ? "needs" : "need"} cover${
        item.noOption ? ` · ${item.noOption} with no free person or day` : ""
      }${pending ? " · leave not approved yet" : ""}`,
      action: "Plan cover",
      ActionIcon: FiUserX,
    };
  }
  if (item.kind === "overload") {
    const w = item.worst;
    return {
      tone: "red",
      Icon: FiAlertTriangle,
      title: `${item.name} is over their working hours on ${plural(item.days.length, "day")}`,
      detail: `${item.days
        .slice(0, 3)
        .map((d) => `${dayLabel(d.date)}: ${formatHoursShort(d.load)} of ${formatHoursShort(d.capacity)}`)
        .join(" · ")}${item.days.length > 3 ? ` · +${item.days.length - 3} more` : ""}${
        item.days.length > 1 ? ` (worst ${dayLabel(w.date)})` : ""
      }`,
      action: "Rebalance",
      ActionIcon: FiShuffle,
    };
  }
  if (item.kind === "cover_undo") {
    return {
      tone: "amber",
      Icon: FiRotateCcw,
      title: `${item.name}'s leave ${rangeLabel(item.startKey, item.endKey)} was ${item.leaveStatus}`,
      detail: `Cover still has ${plural(item.tasks, "task")} moved or handed over for it. Put ${item.tasks === 1 ? "it" : "them"} back?`,
      action: "Review & undo",
      ActionIcon: FiRotateCcw,
    };
  }
  // Same numbers as the planner: what it can create, apart from what it cannot
  const noPeople = item.blocked - item.needFlow;
  const parts = [
    item.needFlow ? `${item.needFlow} ${item.needFlow === 1 ? "needs" : "need"} a task flow` : "",
    noPeople ? `${noPeople} ${noPeople === 1 ? "has" : "have"} nobody to do ${noPeople === 1 ? "it" : "them"}` : "",
    item.existing ? `${item.existing} may already exist as extra work` : "",
    item.excluded ? `${item.excluded} left out (${plural(item.excludedClients, "client")} paused, closed or ended)` : "",
  ].filter(Boolean);
  return {
    tone: "indigo",
    Icon: FiCalendar,
    title: item.ready
      ? `${monthLabel(item.month)}: ${plural(item.ready, "piece")} of client work ready to plan`
      : `${monthLabel(item.month)}: ${plural(item.pieces, "piece")} of client work to check, none ready to plan`,
    detail: `${item.ready && parts.length ? "Also " : ""}${[...parts, plural(item.clients, "client")].join(" · ")}${item.next ? " · next month" : ""}`,
    action: item.ready ? "Plan the month" : "Check",
    ActionIcon: FiCalendar,
  };
};

// Which tasks a former employee still holds (names come with the item, up to 5 per kind)
const HELD = [
  ["rules", "Recurring work"],
  ["subTasks", "Open tasks"],
  ["tasks", "Main tasks"],
  ["flowStages", "Flow stages"],
  ["checklists", "Checklist"],
];

const HeldTasks = ({ item }) => (
  <div className="mt-1.5 flex flex-col gap-1.5" data-testid="attention-held">
    {HELD.map(([key, label]) => {
      const names = item.titles?.[key] || [];
      const total = item[key] || 0;
      if (!total) return null;
      return (
        <div key={key}>
          <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
            {label} ({total})
          </p>
          <ul className="flex flex-wrap gap-1">
            {names.map((name, i) => (
              <li key={`${name}-${i}`} className="max-w-full truncate rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] text-red-700" title={name}>
                {name}
              </li>
            ))}
            {total > names.length && (
              <li className="px-1 py-0.5 text-[11px] text-gray-400">+{total - names.length} more</li>
            )}
          </ul>
        </div>
      );
    })}
  </div>
);

const AttentionRow = ({ item, onOpen }) => {
  const text = describe(item);
  const tone = TONE[text.tone];
  const [expanded, setExpanded] = useState(false);
  const canExpand = item.kind === "former_employee" && Boolean(item.titles);
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border border-gray-100 bg-white px-3 py-2.5 sm:flex-row sm:items-start"
      data-testid="attention-item"
      data-kind={item.kind}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tone.icon}`}>
          <text.Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          {canExpand ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="block w-full text-left"
              aria-expanded={expanded}
              data-testid="attention-expand"
            >
              <p className="text-[13px] font-semibold leading-snug text-gray-800">{text.title}</p>
              <p className="text-[11px] leading-snug text-gray-500">
                {text.detail}{" "}
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#3F8CFF]">
                  {expanded ? "Hide tasks" : "Show tasks"}
                  {expanded ? <FiChevronUp className="h-3 w-3" /> : <FiChevronDown className="h-3 w-3" />}
                </span>
              </p>
            </button>
          ) : (
            <>
              <p className="text-[13px] font-semibold leading-snug text-gray-800">{text.title}</p>
              <p className="text-[11px] leading-snug text-gray-500">{text.detail}</p>
            </>
          )}
          {canExpand && expanded && <HeldTasks item={item} />}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className={`flex shrink-0 items-center justify-center gap-1.5 self-stretch rounded-lg px-3 py-1.5 text-xs font-bold sm:self-auto ${tone.button}`}
        data-testid="attention-action"
      >
        <text.ActionIcon className="h-3.5 w-3.5" /> {text.action}
      </button>
    </li>
  );
};

// Leave cover in a window of its own (the same panel as on the leave page)
const CoverWindow = ({ item, onClose }) => (
  <div className="fixed inset-0 z-[81] flex items-center justify-center bg-slate-900/40 p-3 backdrop-blur-sm" onClick={onClose}>
    <div
      className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[24px] bg-white p-5 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
      data-testid="attention-cover"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-800">
          {item.kind === "cover_undo" ? "Undo leave cover" : "Plan cover"} · {firstName(item.name)}
        </h2>
        <button type="button" onClick={onClose} className="rounded-xl bg-slate-50 p-2 text-slate-400 hover:text-slate-600" aria-label="Close">
          <FiX />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <LeaveCoverPanel vacationId={item.vacationId} />
      </div>
    </div>
  </div>
);

/** month: the month the dashboard is showing (YYYY-MM); leave out on pages without one. */
const AttentionPanel = ({ month }) => {
  const canSee = useCanSeeAttention();
  const { data, isLoading } = useAttention(canSee, month);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const openItem = (item) => (LINKS[item.kind] ? navigate(LINKS[item.kind](item)) : setOpen(item));

  if (!canSee || isLoading || !data?.items?.length) {
    // Keep a window that is open (the item may have just been fixed)
    return open ? <Opened open={open} onClose={() => close(queryClient, setOpen)} /> : null;
  }

  const items = data.items;
  const visible = showAll ? items : items.slice(0, SHOWN);
  const urgent = items.filter(
    (i) => ["leave_clash", "overload", "former_employee", "team_gap"].includes(i.kind) || (i.kind === "exit_due" && i.level !== "soon")
  ).length;

  return (
    <section
      className={`mt-3 mb-2 w-full rounded-2xl border bg-white p-3 shadow-sm sm:p-4 ${urgent ? "border-red-200" : "border-amber-200"}`}
      data-testid="attention-panel"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`relative flex h-2.5 w-2.5`}>
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${urgent ? "bg-red-400" : "bg-amber-400"}`} />
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${urgent ? "bg-red-500" : "bg-amber-500"}`} />
          </span>
          <h2 className="text-sm font-bold text-gray-800">Needs your attention</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold text-white ${urgent ? "bg-red-500" : "bg-amber-500"}`}
            data-testid="attention-count"
          >
            {items.length}
          </span>
        </div>
        <p className="hidden text-[11px] text-gray-400 sm:block">Nothing changes until you approve it</p>
      </div>
      <ul className="flex flex-col gap-1.5">
        {visible.map((item) => (
          <AttentionRow key={item.key} item={item} onOpen={openItem} />
        ))}
      </ul>
      {items.length > SHOWN && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-gray-700"
          data-testid="attention-more"
        >
          {showAll ? (
            <>
              <FiChevronUp /> Show fewer
            </>
          ) : (
            <>
              <FiChevronDown /> Show all {items.length}
            </>
          )}
        </button>
      )}
      {open && <Opened open={open} onClose={() => close(queryClient, setOpen)} />}
    </section>
  );
};

// After any fix, the list is read again
const close = (queryClient, setOpen) => {
  setOpen(null);
  queryClient.invalidateQueries({ queryKey: ["attention"] });
};

const Opened = ({ open, onClose }) => {
  if (open.kind === "overload") return <RebalancePanel key={open.userId} userId={open.userId} name={open.name} onClose={onClose} />;
  if (open.kind === "month_plan") return <MonthPlannerPanel key={open.month} month={open.month} onClose={onClose} />;
  if (open.kind === "former_employee") return <HandoverPanel employeeId={open.userId} name={open.name} onClose={onClose} />;
  if (open.kind === "medical_document") return <MedicalReviewWindow item={open} onClose={onClose} />;
  if (open.kind === "team_gap") return <TeamGapWindow item={open} onClose={onClose} />;
  if (open.kind === "exit_due") return <ExitDrawer exitId={open.exitId} onClose={onClose} canManage />;
  return <CoverWindow item={open} onClose={onClose} />;
};

export default AttentionPanel;
