import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiCamera, FiSquare, FiX, FiLoader } from "react-icons/fi";
import { useSupportReporter } from "../ReporterContext";
import { formatDuration, MAX_RECORDING_SEC } from "../utils";

/**
 * Floating bar while the person is away from the report form: choosing the
 * page to screenshot, or recording their screen. It is left out of the
 * screenshot itself (data-support-ignore).
 */
const CaptureBar = () => {
  const { mode, recordingSince, captureNow, stopRecording, cancelCapture } = useSupportReporter();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (mode !== "recording") return undefined;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [mode]);

  const elapsed = recordingSince ? (now - recordingSince) / 1000 : 0;

  return createPortal(
    <div
      data-support-ignore
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[10050] w-[calc(100%-24px)] max-w-xl"
      role="status"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xl">
        {mode === "recording" ? (
          <>
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-800">
                Recording {formatDuration(elapsed)}
                <span className="font-medium text-slate-400"> / {formatDuration(MAX_RECORDING_SEC)}</span>
              </p>
              <p className="text-xs text-slate-500 truncate">Use the CRM to show the problem. Talk through it if your mic is on.</p>
            </div>
            <button
              type="button"
              onClick={cancelCapture}
              className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-50"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={stopRecording}
              className="h-9 px-3.5 rounded-xl bg-red-500 text-white text-xs font-semibold hover:bg-red-600 flex items-center gap-1.5"
            >
              <FiSquare className="w-3.5 h-3.5" /> Stop
            </button>
          </>
        ) : mode === "capturing" ? (
          <>
            <FiLoader className="w-4 h-4 animate-spin text-blue-500" />
            <p className="text-sm font-semibold text-slate-700">Taking the screenshot…</p>
          </>
        ) : (
          <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FiCamera className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-800">Go to the page with the problem</p>
              <p className="text-xs text-slate-500">Open it from the menu, then press Capture. Your report is kept.</p>
            </div>
            <button
              type="button"
              onClick={cancelCapture}
              className="h-9 w-9 md:w-auto md:px-3 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-50 flex items-center justify-center"
              aria-label="Back to the report"
            >
              <FiX className="w-4 h-4 md:hidden" />
              <span className="hidden md:inline">Back to report</span>
            </button>
            <button
              type="button"
              onClick={captureNow}
              className="h-9 px-3.5 rounded-xl bg-[#3F8CFF] text-white text-xs font-semibold hover:bg-blue-600 flex items-center gap-1.5"
            >
              <FiCamera className="w-3.5 h-3.5" /> Capture
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

export default CaptureBar;
