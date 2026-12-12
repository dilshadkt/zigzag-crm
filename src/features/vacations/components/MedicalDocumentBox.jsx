import React, { useRef, useState } from "react";
import { FiAlertCircle, FiCheckCircle, FiClock, FiEye, FiFileText, FiUpload } from "react-icons/fi";
import { useRejectMedicalDocument, useUploadMedicalDocument } from "../hooks/useVacations";
import { openMedicalDocument } from "../api/vacationApi";
import { medicalDocumentState, SICK_LEAVE_DOCUMENT_AFTER_DAYS } from "../../../utils/leaveEntitlement";

export const MEDICAL_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";
export const MEDICAL_MAX_MB = 10;

/** A message when the chosen file cannot be sent, else "". */
export const medicalFileProblem = (file) => {
  if (!file) return "";
  const ext = `.${String(file.name).split(".").pop()}`.toLowerCase();
  if (!MEDICAL_ACCEPT.split(",").includes(ext)) return "Choose a PDF or a photo (JPG, PNG or WebP).";
  if (file.size > MEDICAL_MAX_MB * 1024 * 1024) return `The file is larger than ${MEDICAL_MAX_MB} MB.`;
  return "";
};

const errorText = (error, fallback) => error?.response?.data?.message || error?.message || fallback;

const STATES = {
  missing: {
    Icon: FiAlertCircle,
    tone: "border-rose-100 bg-rose-50/60 text-rose-600",
    title: "Medical document needed",
    detail: `Sick leave of more than ${SICK_LEAVE_DOCUMENT_AFTER_DAYS} days is approved only with a medical document.`,
  },
  rejected: {
    Icon: FiAlertCircle,
    tone: "border-rose-100 bg-rose-50/60 text-rose-600",
    title: "Another medical document needed",
    detail: "HR could not accept the document that was sent.",
  },
  submitted: {
    Icon: FiClock,
    tone: "border-amber-100 bg-amber-50/60 text-amber-700",
    title: "Medical document sent",
    detail: "Waiting for HR to check it and approve the leave.",
  },
  accepted: {
    Icon: FiCheckCircle,
    tone: "border-emerald-100 bg-emerald-50/60 text-emerald-700",
    title: "Medical document accepted",
    detail: "",
  },
  attached: {
    Icon: FiFileText,
    tone: "border-slate-100 bg-slate-50 text-slate-600",
    title: "Medical document attached",
    detail: "",
  },
};

/**
 * The medical document of a sick leave: what state it is in, and what this
 * person can do about it. canUpload: the employee, or HR on their behalf.
 * canReview: HR or a leave approver (may ask for another document).
 */
const MedicalDocumentBox = ({ request, canUpload = false, canReview = false, onChanged }) => {
  const vacationId = request?.id || request?._id;
  const doc = request?.medicalDocument || null;
  const state = medicalDocumentState(request) || (doc ? "attached" : null);
  const fileInput = useRef(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const upload = useUploadMedicalDocument();
  const reject = useRejectMedicalDocument();

  if (!state || !vacationId) return null;
  const waiting = request.status === "pending";
  const look = STATES[state];

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = medicalFileProblem(file);
    if (problem) return setError(problem);
    setError("");
    try {
      await upload.mutateAsync({ vacationId, file });
      onChanged?.();
    } catch (err) {
      setError(errorText(err, "Could not upload the document. Please try again."));
    }
  };

  const handleView = async () => {
    setError("");
    try {
      await openMedicalDocument(vacationId, doc?.name);
    } catch (err) {
      setError(errorText(err, "Could not open the document."));
    }
  };

  const handleAskAgain = async () => {
    if (!note.trim()) return setError("Say what is wrong with the document.");
    setError("");
    try {
      await reject.mutateAsync({ vacationId, note: note.trim() });
      setAsking(false);
      setNote("");
      onChanged?.();
    } catch (err) {
      setError(errorText(err, "Could not send that. Please try again."));
    }
  };

  const showUpload = canUpload && waiting && request.type === "sick_leave";
  const uploadLabel = upload.isPending
    ? "Uploading..."
    : !doc
      ? "Upload document"
      : state === "rejected"
        ? "Upload another"
        : "Replace";

  return (
    <div className={`mt-1 rounded-xl border px-2.5 py-2 ${look.tone}`} data-testid="medical-document" data-state={state}>
      <div className="flex items-start gap-2">
        <look.Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold leading-snug">{look.title}</p>
          {look.detail && <p className="text-[10px] font-medium leading-snug opacity-80">{look.detail}</p>}
          {state === "rejected" && doc?.reviewNote && (
            <p className="mt-0.5 text-[10px] font-semibold leading-snug">
              {doc.reviewedByName ? `${doc.reviewedByName}: ` : "HR: "}
              {doc.reviewNote}
            </p>
          )}
          {doc && (
            <p className="mt-0.5 truncate text-[10px] font-medium opacity-70" title={doc.name}>
              {doc.name}
              {doc.uploadedByName ? ` · sent by ${doc.uploadedByName}` : ""}
            </p>
          )}
        </div>
      </div>

      {(doc || showUpload || (canReview && waiting && doc?.status === "submitted")) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {doc && (
            <button
              type="button"
              onClick={handleView}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-600 shadow-sm hover:text-indigo-600"
            >
              <FiEye className="h-3 w-3" /> View
            </button>
          )}
          {showUpload && (
            <>
              <input ref={fileInput} type="file" accept={MEDICAL_ACCEPT} className="hidden" onChange={handleFile} />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={upload.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                data-testid="medical-upload"
              >
                <FiUpload className="h-3 w-3" /> {uploadLabel}
              </button>
            </>
          )}
          {canReview && waiting && doc?.status === "submitted" && !asking && (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-rose-500 shadow-sm hover:text-rose-600"
            >
              Ask for another
            </button>
          )}
        </div>
      )}

      {asking && (
        <div className="mt-1.5 flex flex-col gap-1.5">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            placeholder="What is wrong with it? e.g. no doctor's stamp, dates not shown"
            className="min-h-[56px] w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleAskAgain}
              disabled={reject.isPending}
              className="rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-600 disabled:opacity-50"
            >
              {reject.isPending ? "Sending..." : "Send to employee"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAsking(false);
                setError("");
              }}
              className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-500"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-1 text-[10px] font-bold text-rose-600">{error}</p>}
    </div>
  );
};

export default MedicalDocumentBox;
