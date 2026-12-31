import { strongestPerDay } from "../../utils/leaveDays";
import React, { useState } from "react";
import PrimaryButton from "../../components/shared/buttons/primaryButton";
import ButtonToggle from "../../components/shared/buttons/buttonToggle";
import Header from "../../components/shared/header";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { RiCalendarCheckLine } from "react-icons/ri";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  addMonths,
  subMonths,
  parseISO,
} from "date-fns";
import {
  useGetCompanyVacations,
  useGetVacationsCalendar,
  useUpdateVacationStatus,
  useUpdateVacationRequest,
  useUpdateMyVacationRequest,
  useCancelMyVacationRequest,
} from "./hooks/useVacations";
import { useGetMyVacations } from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import { isOnProbation } from "../../utils/leaveEntitlement";

import VacationCard from "./components/VacationCard";
import VacationRequestModal from "./components/VacationRequestModal";
import {
  VacationCardsShimmer,
  VacationCalendarShimmer,
} from "./components/VacationShimmer";

const LEAVE_LABELS = {
  vacation: "Casual Leave",
  sick_leave: "Sick leave",
  remote_work: "Work remotely",
  unpaid_leave: "Unpaid leave",
  on_duty: "On duty",
  comp_off: "Comp-off",
};

const Vacations = () => {
  const { isCompany, user } = useAuth();
  const { hasPermission } = usePermissions();
  const [stat, setStat] = useState("Leave");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState(null);

  // Anyone who can open the HR Dashboard sees every employee's requests and
  // can approve or reject them, like the admin.
  // This must match checkPermissionOrHrAccess on the API (it only accepts these
  // exact entries). hasAccessToRoute is looser (a bare "/" entry matches every
  // route), so using it here made the page ask for company-wide data the server
  // then refused with a 403.
  const hrRoutes = user?.positionDetails?.allowedRoutes || [];
  const hasHrAccess = hrRoutes.some(
    (route) => route === "hr-dashboard" || route === "/hr-dashboard" || route === "*"
  );
  const canViewAll = isCompany || hasHrAccess;
  const canViewCompanyVacations =
    canViewAll || hasPermission("vacations", "view");
  const canCreateVacationRequest =
    isCompany || hasPermission("vacations", "create");
  const canApproveVacations =
    canViewAll || hasPermission("vacations", "approve");
  const canEditVacations = isCompany || hasPermission("vacations", "edit");
  const currentUserOnProbation = isOnProbation(user);
  const canOpenRequestModal = canCreateVacationRequest;

  // We removed the Access Denied block so employees can view their own vacations

  const month = currentDate.getMonth() + 1;
  const year = currentDate.getFullYear();
  const isVacationsTab = stat === "Leave";
  const isCalendarTab = stat === "Calendar";

  const {
    data: companyVacationsData,
    isLoading: isLoadingEmployees,
    error: companyError,
  } = useGetCompanyVacations(month, year, canViewCompanyVacations && isVacationsTab);

  const {
    data: calendarData,
    isLoading: isLoadingCalendar,
    error: calendarError,
  } = useGetVacationsCalendar(month, year, canViewCompanyVacations && isCalendarTab);

  // If the server refuses the company-wide data anyway, fall back to the person's
  // own leave instead of leaving the page blank.
  const companyViewForbidden =
    companyError?.response?.status === 403 || calendarError?.response?.status === 403;
  const canViewVacations = canViewCompanyVacations && !companyViewForbidden;

  const { data: myVacationsData, isLoading: isLoadingMyVacations } =
    useGetMyVacations(!canViewVacations);

  const updateVacationMutation = useUpdateVacationStatus();
  const updateVacationRequestMutation = useUpdateVacationRequest();
  const updateMyRequestMutation = useUpdateMyVacationRequest();
  const cancelMyRequestMutation = useCancelMyVacationRequest();

  const handleEditMyRequest = (vacationId, data) =>
    updateMyRequestMutation.mutateAsync({ vacationId, data });
  const handleCancelMyRequest = (vacationId) => cancelMyRequestMutation.mutateAsync(vacationId);

  const handleUpdateVacationStatus = ({ vacationId, status, notes = "" }) => {
    return updateVacationMutation.mutateAsync({ vacationId, status, notes });
  };

  const handleModifyVacationRequest = (vacationId, updates) => {
    return updateVacationRequestMutation.mutateAsync({
      vacationId,
      data: updates,
    });
  };

  const handleLeaveCellClick = (employeeData, date) => {
    const targetDateStr = format(date, "yyyy-MM-dd");
    const vacationOnDate = employeeData?.dates?.find(
      (d) => d.date === targetDateStr
    );
    if (!vacationOnDate) {
      setSelectedLeave(null);
      return;
    }

    setSelectedLeave({
      employeeName: employeeData.employee?.name,
      date: targetDateStr,
      type: vacationOnDate.type,
      status: vacationOnDate.status,
    });
  };

  const handlePrevMonth = () => {
    setSelectedLeave(null);
    setCurrentDate(subMonths(currentDate, 1));
  };
  const handleNextMonth = () => {
    setSelectedLeave(null);
    setCurrentDate(addMonths(currentDate, 1));
  };
  const firstDay = startOfMonth(currentDate);
  const lastDay = endOfMonth(currentDate);
  const daysInMonth = eachDayOfInterval({ start: firstDay, end: lastDay });
  const formattedDate = (date) => format(new Date(date), "yyyy-MM-dd");

  const calendarDays = [
    ...daysInMonth.map((date) => ({
      day: format(date, "EEE"),
      date: format(date, "d"),
      fullDate: date,
    })),
    ...Array(31 - daysInMonth.length).fill({ day: "", date: "" }),
  ];

  const generateBgColor = (employeeData, date) => {
    if (!employeeData?.dates) return ["#F4F9FD", true, false];

    const targetDateStr = format(date, "yyyy-MM-dd");

    const vacationOnDate = employeeData.dates.find((d) => {
      return d.date === targetDateStr;
    });

    if (!vacationOnDate) return ["#F4F9FD", true, false];

    const isApproved = vacationOnDate.status === "approved";
    const isModifiedOut = vacationOnDate.status === "modified_out";
    const isHalfDay = vacationOnDate.isHalfDay;
    const halfDayType = vacationOnDate.halfDayType;

    if (vacationOnDate.type === "remote_work") {
      return ["#6D5DD3", isApproved, isModifiedOut, isHalfDay, halfDayType];
    } else if (vacationOnDate.type === "sick_leave") {
      return ["#F65160", isApproved, isModifiedOut, isHalfDay, halfDayType];
    } else if (vacationOnDate.type === "vacation") {
      return ["#15C0E6", isApproved, isModifiedOut, isHalfDay, halfDayType];
    } else if (vacationOnDate.type === "unpaid_leave") {
      return ["#64748B", isApproved, isModifiedOut, isHalfDay, halfDayType];
    } else if (vacationOnDate.type === "on_duty") {
      return ["#F59E0B", isApproved, isModifiedOut, isHalfDay, halfDayType];
    } else if (vacationOnDate.type === "comp_off") {
      return ["#14B8A6", isApproved, isModifiedOut, isHalfDay, halfDayType];
    }

    return ["#F4F9FD", true, false, false, null];
  };

  let displayedEmployees = companyVacationsData?.employees;
  let displayedCalendar = calendarData?.calendar;

  if (!canViewVacations) {
    // If they can't view company vacations, mock the structure using their own data
    displayedEmployees = [
      {
        employee: {
          id: user?._id || user?.id,
          name: user?.name || "Me",
          profileImage: user?.profileImage || null,
          isOnProbation: Boolean(user?.isOnProbation),
          joiningDate: user?.joiningDate || null,
        },
        vacations: {
          vacation: myVacationsData?.summary?.vacation || 0,
          sick_leave: myVacationsData?.summary?.sick_leave || 0,
          remote_work: myVacationsData?.summary?.remote_work || 0,
          unpaid_leave: myVacationsData?.summary?.unpaid_leave || 0,
          on_duty: myVacationsData?.summary?.on_duty || 0,
          comp_off: myVacationsData?.summary?.comp_off || 0,
        },
        vacationRequests: (myVacationsData?.vacations || []).map(v => ({
          ...v,
          id: v._id,
        })),
      },
    ];

    // Build their own calendar dates
    const myDates = [];
    (myVacationsData?.vacations || []).forEach((vacation) => {
      const vStart = new Date(vacation.startDate);
      const vEnd = new Date(vacation.endDate);
      const eStart = new Date(Math.max(vStart.getTime(), startOfMonth(currentDate).getTime()));
      const eEnd = new Date(Math.min(vEnd.getTime(), endOfMonth(currentDate).getTime()));

      const curr = new Date(eStart);
      while (curr <= eEnd) {
        myDates.push({
          date: format(curr, "yyyy-MM-dd"),
          type: vacation.type,
          status: vacation.status,
          isHalfDay: Boolean(vacation.isHalfDay),
          halfDayType: vacation.halfDayType || null,
          isOriginal: true,
        });
        curr.setDate(curr.getDate() + 1);
      }
    });

    displayedCalendar = [
      {
        employee: {
          id: user?._id || user?.id,
          name: user?.name || "Me",
          profileImage: user?.profileImage || null,
          isOnProbation: Boolean(user?.isOnProbation),
          joiningDate: user?.joiningDate || null,
        },
        dates: strongestPerDay(myDates),
      }
    ];
  } else if (!canViewAll && user?._id) {
    displayedEmployees = companyVacationsData?.employees?.filter(
      (item) => (item.employee?._id || item.employee?.id) === user._id
    );
    displayedCalendar = calendarData?.calendar?.filter(
      (item) => (item.employee?._id || item.employee?.id) === user._id
    );
  }

  const isTabLoading = canViewVacations
    ? isVacationsTab
      ? isLoadingEmployees
      : isLoadingCalendar
    : isLoadingMyVacations;

  const renderStat = () => {
    if (isTabLoading) {
      return isVacationsTab ? (
        <VacationCardsShimmer />
      ) : (
        <VacationCalendarShimmer />
      );
    }

    if (
      !canApproveVacations &&
      !canEditVacations &&
      !canCreateVacationRequest
    ) {
      return (
        <div className="bg-white h-full flexCenter rounded-3xl p-6 text-center">
          <div className="max-w-md">
            <div className="w-16 h-16 bg-blue-100 rounded-full flexCenter mx-auto mb-4">
              <svg
                className="w-8 h-8 text-blue-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              View Only Access
            </h3>
            <p className="text-gray-600 mb-4">
              You can view vacation data but don't have permission to manage
              vacation requests. Contact your administrator for management
              permissions.
            </p>
            <div className="text-sm text-gray-500">
              Available permissions:{" "}
              <span className="font-medium">vacations.view</span>
            </div>
          </div>
        </div>
      );
    }

    if (stat === "Leave") {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 mt-3 pb-6">
          {displayedEmployees?.map((item, index) => (
            <VacationCard
              key={index}
              item={item}
              updateStatus={handleUpdateVacationStatus}
              canApproveVacations={canApproveVacations}
              canModifyVacations={canEditVacations}
              onModifyRequest={handleModifyVacationRequest}
              currentUserId={user?._id || user?.id}
              onEditMyRequest={handleEditMyRequest}
              onCancelMyRequest={handleCancelMyRequest}
              month={month}
              year={year}
            />
          ))}

          {displayedEmployees?.length === 0 && (
            <div className="col-span-full bg-white h-64 flexCenter rounded-3xl p-6 text-center text-gray-400 border border-dashed border-gray-200">
              <div className="flex flex-col items-center gap-2">
                <RiCalendarCheckLine size={48} className="text-gray-200" />
                <p className="font-medium">No casual leave data available</p>
                <p className="text-sm">Add casual leave requests to see them here.</p>
              </div>
            </div>
          )}
        </div>
      );
    } else {
      return (
        <div className="w-full h-full flex flex-col mt-3 overflow-hidden bg-white rounded-3xl">
          <div className="min-h-[88px] w-full flex">
            <div className="min-w-[240px] border-b border-r border-[#E6EBF5] h-full flexCenter">
              <div className="flexBetween w-full pl-6 pr-4">
                <h4 className="font-medium">Employees</h4>
                <PrimaryButton
                  icon={"/icons/search.svg"}
                  className={"bg-[#F4F9FD]"}
                />
              </div>
            </div>
            <div className="w-full border-b border-[#E6EBF5] flex flex-col">
              <div className="w-full h-full flexCenter relative bg-slate-50/30">
                <span className="font-bold text-slate-500 text-xs tracking-wide uppercase">
                  {format(currentDate, "MMMM yyyy")}
                </span>
              </div>
              <div className="h-full gap-x-1 grid grid-cols-31 overflow-x-auto flexStart m-1">
                {calendarDays.map((item, index) => (
                  <div
                    key={index}
                    className="w-full min-w-[28px] h-10 rounded-[7px] bg-[#F4F9FD] flexCenter flex-col"
                  >
                    <span className="text-[13px] font-medium text-[#7D8593]">
                      {item?.date}
                    </span>
                    <span className="text-[11px] text-[#7D8594] -translate-y-1">
                      {item?.day}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="w-full border-b overflow-y-auto flexStart border-[#E6EBF5] h-full">
            <div className="w-full h-full overflow-y-auto">
              {displayedCalendar?.map((employee, index) => (
                <div className="flex w-full" key={index}>
                  <div
                    className="min-h-[52px] min-w-[240px] border-r border-b border-[#E6EBF5] flexStart gap-x-[10px]
                      px-6"
                  >
                    <div className="w-6 h-6 overflow-hidden rounded-full flexCenter bg-gray-200">
                      {employee.employee.profileImage ? (
                        <img
                          src={employee.employee.profileImage}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-medium">
                          {employee.employee.name.charAt(0)}
                        </span>
                      )}
                    </div>
                    <span>{employee.employee.name}</span>
                  </div>
                  <div className="w-full h-[52px] border-b border-[#E6EBF5] gap-x-1 grid grid-cols-31 flexStart px-1">
                    {daysInMonth.map((date, idx) => {
                      const [bgColor, isApproved, isModifiedOut, isHalfDay, halfDayType] =
                        generateBgColor(employee, date);

                      let bgStyle = {
                        background: bgColor,
                        opacity: isModifiedOut ? 0.05 : isApproved ? 1 : 0.2,
                      };

                      if (isHalfDay && halfDayType) {
                        if (halfDayType === "first_half") {
                          bgStyle.background = `linear-gradient(to right, ${bgColor} 50%, transparent 50%)`;
                        } else if (halfDayType === "second_half") {
                          bgStyle.background = `linear-gradient(to right, transparent 50%, ${bgColor} 50%)`;
                        }
                      }

                      return (
                        <div
                          title={formattedDate(date)}
                          key={idx}
                          onClick={() => handleLeaveCellClick(employee, date)}
                          style={{
                            borderColor: isModifiedOut ? "#E6EBF5" : bgColor,
                          }}
                          className={`min-w-[28px] overflow-hidden w-full h-10 rounded-[7px] 
                          ${!isApproved && `border-[1.55px]`}
                          ${isModifiedOut && "border-dashed border-gray-300"}
                          flexCenter flex-col cursor-pointer`}
                        >
                          <div
                            style={bgStyle}
                            className="w-full h-full rounded-[5px]"
                          ></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {displayedCalendar?.length === 0 && (
                <div className="w-full p-4 text-center text-gray-500">
                  No employee data available
                </div>
              )}
            </div>
          </div>
          <div className="min-h-[75px] w-full flexStart">
            <div className="min-w-[240px] h-full border-r border-[#E6EBF5]"></div>
            <div className="w-full h-full px-7 flexCenter">
              <div className="w-full flex flex-col gap-3">
                {selectedLeave && (
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-100 px-4 py-2">
                    <div className="text-[12px] text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {selectedLeave.employeeName}
                      </span>
                      {" · "}
                      {format(parseISO(selectedLeave.date), "MMM dd, yyyy")}
                      {" · "}
                      {LEAVE_LABELS[selectedLeave.type] || selectedLeave.type}
                      {" · "}
                      <span className="capitalize">
                        {selectedLeave.status.replace("_", " ")}
                      </span>
                    </div>
                    <button
                      onClick={() => setSelectedLeave(null)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                )}
                <div className="w-full grid grid-cols-2 lg:grid-cols-6 gap-4">
                  <div className="flex flex-col gap-y-1">
                    <span className="text-sm text-[#7D8592] font-medium">
                      Sick Leave
                    </span>
                    <div className="flexStart gap-x-2">
                      <div className="w-[10px] h-[10px] rounded-full bg-red-400"></div>
                      <span>Approved</span>
                      <div className="w-[10px] ml-5 h-[10px] rounded-full border-2 border-red-400 bg-red-400/50"></div>
                      <span>Pending</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <span className="text-sm text-[#7D8592] font-medium">
                      Work remotely
                    </span>
                    <div className="flexStart gap-x-2">
                      <div className="w-[10px] h-[10px] rounded-full bg-[#6D5DD3]"></div>
                      <span>Approved</span>
                      <div className="w-[10px] ml-5 h-[10px] rounded-full border-2 border-[#6D5DD3] bg-[#6D5DD3]/50"></div>
                      <span>Pending</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <span className="text-sm text-[#7D8592] font-medium">
                      Casual Leave
                    </span>
                    <div className="flexStart gap-x-2">
                      <div className="w-[10px] h-[10px] rounded-full bg-[#15C0E6]"></div>
                      <span>Approved</span>
                      <div className="w-[10px] ml-5 h-[10px] rounded-full border-2 border-[#15C0E6] bg-[#15C0E6]/50"></div>
                      <span>Pending</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <span className="text-sm text-[#7D8592] font-medium">
                      Unpaid Leave
                    </span>
                    <div className="flexStart gap-x-2">
                      <div className="w-[10px] h-[10px] rounded-full bg-slate-500"></div>
                      <span>Approved</span>
                      <div className="w-[10px] ml-5 h-[10px] rounded-full border-2 border-slate-500 bg-slate-500/50"></div>
                      <span>Pending</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <span className="text-sm text-[#7D8592] font-medium">
                      On Duty
                    </span>
                    <div className="flexStart gap-x-2">
                      <div className="w-[10px] h-[10px] rounded-full bg-amber-500"></div>
                      <span>Approved</span>
                      <div className="w-[10px] ml-5 h-[10px] rounded-full border-2 border-amber-500 bg-amber-500/50"></div>
                      <span>Pending</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <span className="text-sm text-[#7D8592] font-medium">
                      Comp-Off
                    </span>
                    <div className="flexStart gap-x-2">
                      <div className="w-[10px] h-[10px] rounded-full bg-teal-500"></div>
                      <span>Approved</span>
                      <div className="w-[10px] ml-5 h-[10px] rounded-full border-2 border-teal-500 bg-teal-500/50"></div>
                      <span>Pending</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <section className="flex flex-col h-full gap-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-2">
        {/* Left: Title */}
        <div className="flex items-center">
          <Header>Leave Reports</Header>
        </div>

        {/* Tab Switch (in the flow, so it can never cover the date filter) */}
        <div className="max-w-full">
          <ButtonToggle
            setValue={setStat}
            value={stat}
            values={["Leave", "Calendar"]}
          />
        </div>

        {/* Right: Date Section + Add Button */}
        <div className="flex items-center gap-3 max-w-full justify-between lg:justify-end">
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-2xl border border-gray-100 shadow-sm">
            <button
              onClick={handlePrevMonth}
              className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-slate-50 hover:text-indigo-600 transition-all"
            >
              <IoIosArrowBack size={16} />
            </button>
            <span className="text-[11px] font-bold text-slate-600 min-w-[100px] text-center uppercase tracking-wide">
              {format(currentDate, "MMMM yyyy")}
            </span>
            <button
              onClick={handleNextMonth}
              className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-slate-50 hover:text-indigo-600 transition-all"
            >
              <IoIosArrowForward size={16} />
            </button>
          </div>

          {canOpenRequestModal && (
            <div className="hidden md:block">
              <PrimaryButton
                icon={"/icons/add.svg"}
                title={"Add Request"}
                className={"px-5 text-white"}
                onclick={() => setShowRequestModal(true)}
              />
            </div>
          )}
          {canCreateVacationRequest && currentUserOnProbation && (
            <div className="hidden md:block px-4 py-2 rounded-2xl bg-amber-50 border border-amber-100 text-[11px] font-semibold text-amber-700">
              Probation: unpaid leave, on duty or comp-off
            </div>
          )}
        </div>
      </div>
      {renderStat()}
      {showRequestModal && (
        <VacationRequestModal onClose={() => setShowRequestModal(false)} />
      )}
    </section>
  );
};

export default Vacations;
