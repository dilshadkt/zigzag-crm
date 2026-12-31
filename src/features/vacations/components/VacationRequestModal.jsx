import React, { useEffect, useState } from "react";
import { useCreateVacationRequest, useGetEmployeeVacations } from "../hooks/useVacations";
import {
  format,
  addDays,
  isAfter,
  isBefore,
  isSameDay,
  parseISO,
} from "date-fns";
import { RxCross2 } from "react-icons/rx";
import { FiFileText, FiUpload } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { useAuth } from "../../../hooks/useAuth";
import { useGetMyVacations, useGetLeavePolicy, useGetAllEmployees } from "../../../api/hooks";
import { usePermissions } from "../../../hooks/usePermissions";
import {
  getLeaveLimits,
  leaveUsedInYear,
  findExceededBalance,
  needsMedicalDocument,
  SICK_LEAVE_DOCUMENT_AFTER_DAYS,
  UNPAID_LEAVE_TYPE,
} from "../../../utils/leaveEntitlement";
import { MEDICAL_ACCEPT, medicalFileProblem } from "./MedicalDocumentBox";
import WorkedDayField from "./WorkedDay";
import { compOffProblem } from "../../../utils/compOff";
import { findLeaveConflict, describeLeaveConflict } from "../../../utils/leaveConflicts";

// What can be requested during probation
const PROBATION_TYPES = [UNPAID_LEAVE_TYPE, "on_duty", "comp_off"];

const VacationRequestModal = ({ onClose }) => {
  const [formData, setFormData] = useState({
    type: "vacation",
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: format(new Date(), "yyyy-MM-dd"),
    project: "",
    reason: "",
    employeeId: "",
    isHalfDay: false,
    halfDayType: "",
    compOffFor: "",
  });
  const [selectionMode, setSelectionMode] = useState("start");
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [medicalFile, setMedicalFile] = useState(null);

  const createVacationMutation = useCreateVacationRequest();

  const { user, isCompany } = useAuth();
  const { hasPermission } = usePermissions();
  const canApproveVacations = isCompany || hasPermission("vacations", "approve");

  const { data: leavePolicy } = useGetLeavePolicy(user?.company);
  const { data: myVacationsData } = useGetMyVacations();

  // Only fetch employees if user is an admin or HR
  const { data: employeesData } = useGetAllEmployees(canApproveVacations);
  const employeesList = canApproveVacations ? (employeesData?.employees || []) : [];
  const { data: employeeVacationsData } = useGetEmployeeVacations(formData.employeeId);

  // Quotas and probation come with the person's leave records, which are fresher
  // than the signed-in user and the employee list
  const selectedEmployee = formData.employeeId
    ? employeesList.find((emp) => emp._id === formData.employeeId)
    : null;
  const targetRecord = formData.employeeId
    ? employeeVacationsData?.employee
    : myVacationsData?.employee;
  const targetEmployee = {
    ...(formData.employeeId ? selectedEmployee : user),
    ...targetRecord,
  };
  const targetOnProbation = Boolean(targetEmployee?.isOnProbation);

  const limits = getLeaveLimits(targetEmployee, leavePolicy || []);

  useEffect(() => {
    if (targetOnProbation) {
      setFormData((prev) =>
        PROBATION_TYPES.includes(prev.type)
          ? prev
          : { ...prev, type: UNPAID_LEAVE_TYPE }
      );
    }
  }, [targetOnProbation]);

  // The person's existing requests: a second request for the same day is not allowed
  const existingRequests = formData.employeeId
    ? employeeVacationsData?.vacations
    : myVacationsData?.vacations;
  const conflictingRequest = findLeaveConflict(existingRequests || [], {
    startDate: formData.startDate,
    endDate: formData.endDate,
    isHalfDay: formData.isHalfDay,
    halfDayType: formData.halfDayType,
  });
  const conflictMessage = conflictingRequest
    ? describeLeaveConflict(conflictingRequest, !formData.employeeId)
    : "";

  // Quotas are yearly: the balances shown are for the year being requested.
  // Nothing is judged until the records and the policy have loaded.
  const balancesReady = Boolean(leavePolicy && targetRecord);
  const used = leaveUsedInYear(existingRequests, new Date(formData.startDate).getUTCFullYear());
  const balanceOf = (type) =>
    limits[type] == null ? "∞" : Math.max(0, limits[type] - used[type]);

  const exceeded = balancesReady
    ? findExceededBalance({
        request: formData,
        limit: limits[formData.type],
        others: existingRequests,
      })
    : null;
  const typeName = formData.type === "vacation" ? "casual leave" : formData.type.replace("_", " ");
  const balanceMessage = exceeded
    ? `${exceeded.remaining > 0 ? `Only ${exceeded.remaining}` : "No"} ${typeName} ${
        exceeded.remaining === 0 || exceeded.remaining > 1 ? "days" : "day"
      } left for ${exceeded.year}. Choose fewer days or another leave type.`
    : "";
  // A missing worked day is only pointed out on submit
  const compOffIssue = compOffProblem(formData, existingRequests);
  const blockedMessage =
    conflictMessage || balanceMessage || (formData.compOffFor ? compOffIssue : "");

  // Long sick leave is approved only with a medical document: it can come now
  // or later from the dashboard
  const needsDocument = needsMedicalDocument(formData);
  const canAttachDocument = formData.type === "sick_leave";

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleTypeChange = (type) => {
    setFormData((prev) => ({
      ...prev,
      type,
      // One comp-off is one day
      ...(type === "comp_off" ? { endDate: prev.startDate } : {}),
    }));
    if (type === "comp_off") setSelectionMode("start");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError("");

    if (targetOnProbation && !PROBATION_TYPES.includes(formData.type)) {
      setSubmitError(
        "During probation only unpaid leave, on duty or comp-off can be requested."
      );
      setIsSubmitting(false);
      return;
    }

    if (formData.isHalfDay && !formData.halfDayType) {
      setSubmitError(
        "Please select which half of the day you are requesting."
      );
      setIsSubmitting(false);
      return;
    }

    if (!formData.reason.trim()) {
      setSubmitError("Please give a reason for the leave request.");
      setIsSubmitting(false);
      return;
    }

    if (blockedMessage || compOffIssue) {
      setSubmitError(blockedMessage || compOffIssue);
      setIsSubmitting(false);
      return;
    }

    const fileProblem = canAttachDocument ? medicalFileProblem(medicalFile) : "";
    if (fileProblem) {
      setSubmitError(fileProblem);
      setIsSubmitting(false);
      return;
    }

    try {
      await createVacationMutation.mutateAsync({
        ...formData,
        medicalDocument: canAttachDocument && medicalFile ? medicalFile : undefined,
        startDate: new Date(formData.startDate).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
        reason: formData.reason.trim(),
        compOffFor: formData.type === "comp_off" ? formData.compOffFor : undefined,
        project: formData.project || undefined,
        employeeId: formData.employeeId || undefined,
        isHalfDay: formData.isHalfDay,
        halfDayType: formData.isHalfDay ? formData.halfDayType : null,
      });
      if (needsDocument && !medicalFile) {
        toast(
          formData.employeeId
            ? "Saved as waiting: it can be approved once a medical document is uploaded."
            : "Leave requested. Upload your medical document from the dashboard so HR can approve it.",
          { icon: "📄", duration: 6000 }
        );
      }
      onClose();
    } catch (error) {
      console.error("Error creating vacation request:", error);
      setSubmitError(
        error.response?.data?.message || "Failed to create vacation request"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const previousMonth = () => {
    setCurrentMonth((prevMonth) => {
      const newMonth = new Date(prevMonth);
      newMonth.setMonth(prevMonth.getMonth() - 1);
      return newMonth;
    });
  };

  const nextMonth = () => {
    setCurrentMonth((prevMonth) => {
      const newMonth = new Date(prevMonth);
      newMonth.setMonth(prevMonth.getMonth() + 1);
      return newMonth;
    });
  };

  const selectDate = (date) => {
    if (selectionMode === "start") {
      setFormData((prev) => ({
        ...prev,
        startDate: format(date, "yyyy-MM-dd"),
        endDate: format(date, "yyyy-MM-dd"),
        isHalfDay: false,
        halfDayType: "",
      }));
      if (formData.type !== "comp_off") setSelectionMode("end");
    } else {
      const startDate = parseISO(formData.startDate);
      if (isBefore(date, startDate)) {
        setFormData((prev) => ({
          ...prev,
          startDate: format(date, "yyyy-MM-dd"),
          endDate: format(startDate, "yyyy-MM-dd"),
          isHalfDay: false,
          halfDayType: "",
        }));
      } else {
        const isSingle = isSameDay(date, startDate);
        setFormData((prev) => ({
          ...prev,
          endDate: format(date, "yyyy-MM-dd"),
          isHalfDay: isSingle ? prev.isHalfDay : false,
          halfDayType: isSingle ? prev.halfDayType : "",
        }));
      }
      setSelectionMode("start");
    }
  };

  const getMonthName = () => format(currentMonth, "MMMM, yyyy");

  const getDaysInMonth = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();

    const days = [];
    for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));

    const firstDayOfWeek = firstDay.getDay() || 7;
    for (let i = 1; i < firstDayOfWeek; i++) days.unshift(addDays(firstDay, -i));

    const remainingDays = 42 - days.length;
    for (let i = 1; i <= remainingDays; i++) days.push(new Date(year, month + 1, i));

    return days;
  };

  const isInRange = (date) => {
    if (!formData.startDate || !formData.endDate) return false;
    const currentDate = new Date(date);
    const startDate = parseISO(formData.startDate);
    const endDate = parseISO(formData.endDate);
    return (
      (isSameDay(currentDate, startDate) || isAfter(currentDate, startDate)) &&
      (isSameDay(currentDate, endDate) || isBefore(currentDate, endDate))
    );
  };

  const isStartDate = (date) => {
    if (!formData.startDate) return false;
    const currentDate = new Date(date);
    const startDate = parseISO(formData.startDate);
    return isSameDay(currentDate, startDate);
  };

  const isEndDate = (date) => {
    if (!formData.endDate) return false;
    const currentDate = new Date(date);
    const endDate = parseISO(formData.endDate);
    return isSameDay(currentDate, endDate);
  };

  const durationDays = Math.ceil(Math.abs(new Date(formData.endDate) - new Date(formData.startDate)) / (1000 * 60 * 60 * 24)) + 1;
  const duration = formData.isHalfDay ? 0.5 : durationDays;
  const isSingleDay = durationDays === 1;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-3xl sm:rounded-[32px] rounded-t-[24px] shadow-2xl shadow-slate-200/50 overflow-hidden max-h-[100dvh] sm:max-h-[90vh] flex flex-col animate-in fade-in zoom-in duration-200">
        <div className="sm:hidden flex items-center justify-between px-4 pt-3 pb-2 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-800 tracking-tight">Request Leave</h2>
            <p className="text-[11px] text-slate-400 font-medium">
              {targetOnProbation
                ? "Probation: unpaid leave, on duty or comp-off only."
                : "Pick dates, type, and reason."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-50 text-slate-400 hover:text-slate-600"
            aria-label="Close"
          >
            <RxCross2 size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-y-auto md:overflow-hidden">
          {/* Left Column: Calendar */}
          <div className="flex-1 bg-slate-50/50 p-4 sm:p-6 md:p-8 border-b md:border-b-0 md:border-r border-slate-100 shrink-0 md:shrink md:overflow-y-auto">
            <div className="flex justify-between items-center mb-4 sm:mb-6 px-1">
              <button
                type="button"
                onClick={previousMonth}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white text-slate-400 hover:text-indigo-500 shadow-sm transition-all"
              >
                <IoIosArrowBack size={16} />
              </button>
              <h3 className="font-bold text-slate-700 text-sm tracking-tight">{getMonthName()}</h3>
              <button
                type="button"
                onClick={nextMonth}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white text-slate-400 hover:text-indigo-500 shadow-sm transition-all"
              >
                <IoIosArrowForward size={16} />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center gap-y-0.5 sm:gap-y-1">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                <div key={i} className="text-[10px] font-bold text-slate-300 mb-1 sm:mb-2 tracking-widest">{day}</div>
              ))}

              {getDaysInMonth().map((day, index) => {
                const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                const inRange = isInRange(day);
                const isStart = isStartDate(day);
                const isEnd = isEndDate(day);

                return (
                  <div
                    key={index}
                    onClick={() => isCurrentMonth && selectDate(day)}
                    className={`
                      h-9 sm:h-10 w-full relative flex items-center justify-center text-xs font-bold cursor-pointer transition-all
                      ${!isCurrentMonth ? "text-slate-200 pointer-events-none" : "text-slate-600"}
                      ${inRange && !isStart && !isEnd ? "bg-indigo-50 text-indigo-600" : ""}
                      ${isStart ? "bg-indigo-600 text-white rounded-l-xl z-10 shadow-md shadow-indigo-100" : ""}
                      ${isEnd ? "bg-indigo-600 text-white rounded-r-xl z-10 shadow-md shadow-indigo-100" : ""}
                      ${isCurrentMonth && !inRange ? "hover:bg-white hover:rounded-xl hover:shadow-sm" : ""}
                    `}
                  >
                    {day.getDate()}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 sm:mt-8 bg-white p-3 sm:p-4 rounded-2xl border border-slate-100 flex items-center justify-between shadow-sm">
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Duration</span>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg inline-block mt-1">
                  {duration} Days
                </span>
              </div>
              <div className="text-right">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Dates</span>
                <span className="block text-[11px] font-bold text-slate-700 mt-0.5">
                  {format(new Date(formData.startDate), "MMM dd")} - {format(new Date(formData.endDate), "MMM dd")}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Fields */}
          <div className="w-full md:w-[320px] p-4 sm:p-6 md:p-8 flex flex-col relative md:overflow-y-auto shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:flex absolute top-6 right-6 text-slate-300 hover:text-slate-500 transition-all"
              aria-label="Close"
            >
              <RxCross2 size={20} />
            </button>

            <div className="mb-5 sm:mb-6 hidden sm:block">
              <h2 className="text-lg font-bold text-slate-800 tracking-tight">Request Leave</h2>
              <p className="text-[11px] text-slate-400 font-medium">
                {targetOnProbation
                  ? "Probation: unpaid leave, on duty or comp-off only."
                  : "Select type and provide a reason."}
              </p>
            </div>

            <div className="space-y-5 sm:space-y-6 flex-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 ml-1">Type</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-50 rounded-xl border border-slate-100">
                  {(targetOnProbation
                    ? [
                        { key: UNPAID_LEAVE_TYPE, label: "unpaid leave" },
                        { key: "on_duty", label: "on duty" },
                        { key: "comp_off", label: "comp-off" },
                      ]
                    : [
                    { key: "vacation", label: "casual leave" },
                    { key: "sick_leave", label: "sick leave" },
                    { key: "remote_work", label: "remote work" },
                    { key: UNPAID_LEAVE_TYPE, label: "unpaid leave" },
                    { key: "on_duty", label: "on duty" },
                    { key: "comp_off", label: "comp-off" },
                  ]).map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleTypeChange(key)}
                      className={`py-2.5 px-2 rounded-lg text-[10px] sm:text-[9px] font-bold transition-all capitalize flex flex-col items-center justify-center min-h-[44px]
                        ${formData.type === key
                          ? "bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50"
                          : "text-slate-400 hover:text-slate-600"
                        }`}
                    >
                      <span>{label.replace("_", " ")}</span>
                      <span className="text-[9px] sm:text-[8px] font-medium text-slate-400 mt-0.5">
                        {key === "on_duty"
                          ? "(field work)"
                          : key === "comp_off"
                            ? "(for a day worked)"
                            : `(${balanceOf(key)} days)`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {formData.type === "comp_off" && (
                <WorkedDayField
                  value={formData.compOffFor}
                  onChange={(compOffFor) => setFormData((prev) => ({ ...prev, compOffFor }))}
                  employeeId={formData.employeeId}
                />
              )}

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 ml-1">Reason <span className="text-rose-500">*</span></label>
                <textarea
                  name="reason"
                  value={formData.reason}
                  onChange={handleChange}
                  required
                  placeholder={
                    formData.type === "on_duty"
                      ? "Client or shoot location, and the purpose..."
                      : formData.type === "comp_off"
                        ? "What you worked on that day..."
                        : "Explain your leave request..."
                  }
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all outline-none min-h-[80px] sm:min-h-[90px] resize-none font-medium text-slate-600"
                />
              </div>

              {canAttachDocument && (needsDocument || medicalFile) && (
                <div
                  className="p-3 rounded-2xl border border-amber-100 bg-amber-50/60"
                  data-testid="medical-notice"
                >
                  <p className="text-[11px] font-bold text-amber-700 flex items-center gap-1.5">
                    <FiFileText className="w-3.5 h-3.5 shrink-0" /> Medical document
                    {needsDocument && <span className="text-rose-500">*</span>}
                  </p>
                  {needsDocument && (
                    <p className="text-[10px] font-medium text-amber-700/80 mt-0.5 leading-snug">
                      Sick leave of more than {SICK_LEAVE_DOCUMENT_AFTER_DAYS} days is approved only after HR
                      checks a medical document. Attach it now, or upload it later from the dashboard.
                    </p>
                  )}
                  <label className="mt-2 flex items-center gap-2 cursor-pointer rounded-xl bg-white border border-amber-100 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:border-indigo-200">
                    <FiUpload className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="truncate">{medicalFile ? medicalFile.name : "Choose PDF or photo"}</span>
                    <input
                      type="file"
                      accept={MEDICAL_ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        e.target.value = "";
                        setSubmitError(medicalFileProblem(file));
                        setMedicalFile(file);
                      }}
                    />
                  </label>
                  {medicalFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setMedicalFile(null);
                        setSubmitError("");
                      }}
                      className="mt-1 text-[10px] font-bold text-slate-400 hover:text-rose-500"
                    >
                      Remove file
                    </button>
                  )}
                </div>
              )}

              {isSingleDay && (
                <div>
                  <label className="flex items-center gap-2 cursor-pointer mb-3">
                    <input
                      type="checkbox"
                      name="isHalfDay"
                      checked={formData.isHalfDay}
                      onChange={(e) => {
                        setFormData(prev => ({
                          ...prev,
                          isHalfDay: e.target.checked,
                          halfDayType: e.target.checked ? "first_half" : "",
                        }));
                      }}
                      className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                    />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Request Half Day</span>
                  </label>

                  {formData.isHalfDay && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, halfDayType: 'first_half' }))}
                        className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                          formData.halfDayType === 'first_half'
                            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                            : "bg-slate-50 text-slate-500 hover:bg-slate-100"
                        } border`}
                      >
                        1st Half
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, halfDayType: 'second_half' }))}
                        className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                          formData.halfDayType === 'second_half'
                            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                            : "bg-slate-50 text-slate-500 hover:bg-slate-100"
                        } border`}
                      >
                        2nd Half
                      </button>
                    </div>
                  )}
                </div>
              )}

              {canApproveVacations && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 ml-1">Employee (Optional)</label>
                  <select
                    name="employeeId"
                    value={formData.employeeId}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all outline-none font-medium"
                    style={{ color: "var(--dk-text, #1e293b)" }}
                  >
                    <option value="" style={{ color: "var(--dk-text, #1e293b)" }}>Select Employee (Default: Self)</option>
                    {employeesList.map(emp => (
                      <option key={emp._id} value={emp._id} style={{ color: "var(--dk-text, #1e293b)" }}>
                        {emp.name || `${emp.firstName} ${emp.lastName}`}
                        {emp.isOnProbation ? " (Probation)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {targetOnProbation && (
                <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-amber-700 text-[11px] font-semibold text-center">
                  Don't have paid leave in probation. Unpaid leave, on duty or comp-off can be requested.
                </div>
              )}

              {(blockedMessage || submitError) && (
                <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-500 text-[10px] font-bold text-center">
                  {blockedMessage || submitError}
                </div>
              )}
            </div>

            <div className="mt-6 sm:mt-8 hidden md:block">
              <button
                type="submit"
                disabled={isSubmitting || Boolean(blockedMessage)}
                className="w-full py-3.5 text-xs font-bold text-white bg-indigo-600 
                rounded-2xl hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-[0.98] shadow-lg shadow-indigo-100"
              >
                {isSubmitting ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </div>
          </div>

          <div className="md:hidden shrink-0 border-t border-slate-100 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="submit"
              disabled={isSubmitting || Boolean(blockedMessage)}
              className="w-full py-3.5 text-xs font-bold text-white bg-indigo-600
              rounded-2xl hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-[0.98] shadow-lg shadow-indigo-100"
            >
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default VacationRequestModal;
