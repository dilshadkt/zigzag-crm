import React from "react";
import { format } from "date-fns";
import { FiFileText } from "react-icons/fi";
import { useGetMyVacations } from "../../api/hooks";
import MedicalDocumentBox from "../../features/vacations/components/MedicalDocumentBox";
import { medicalDocumentState, SICK_LEAVE_DOCUMENT_AFTER_DAYS } from "../../utils/leaveEntitlement";

const range = (leave) => {
  const start = format(new Date(leave.startDate), "MMM d");
  const end = format(new Date(leave.endDate), "MMM d");
  return start === end ? start : `${start} – ${end}`;
};

const dayCount = (leave) =>
  Math.round((new Date(leave.endDate) - new Date(leave.startDate)) / 86400000) + 1;

/**
 * On the employee's dashboard: their waiting sick leave of more than 2 days
 * that HR can approve only with a medical document. Upload it here.
 */
const MedicalDocumentReminder = () => {
  const { data } = useGetMyVacations();
  const waiting = (data?.vacations || []).filter(
    (leave) => leave.status === "pending" && medicalDocumentState(leave)
  );
  if (!waiting.length) return null;

  const toSend = waiting.filter((leave) => ["missing", "rejected"].includes(medicalDocumentState(leave)));

  return (
    <section
      className={`mt-3 mb-2 w-full rounded-2xl border bg-white p-3 shadow-sm sm:p-4 ${
        toSend.length ? "border-rose-200" : "border-amber-200"
      }`}
      data-testid="medical-reminder"
    >
      <div className="mb-2 flex items-start gap-2.5">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            toSend.length ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"
          }`}
        >
          <FiFileText className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-gray-800">
            {toSend.length
              ? "Upload your medical document to get it counted as sick leave"
              : "Your medical document is with HR"}
          </h2>
          <p className="text-[11px] leading-snug text-gray-500">
            Sick leave of more than {SICK_LEAVE_DOCUMENT_AFTER_DAYS} days is approved only after HR checks a
            medical document. Without one it will not be granted as sick leave.
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {waiting.map((leave) => (
          <li key={leave._id} className="rounded-xl border border-gray-100 px-3 py-2">
            <p className="text-[12px] font-semibold text-gray-700">
              Sick leave · {range(leave)} · {dayCount(leave)} days
            </p>
            <MedicalDocumentBox request={leave} canUpload />
          </li>
        ))}
      </ul>
    </section>
  );
};

export default MedicalDocumentReminder;
