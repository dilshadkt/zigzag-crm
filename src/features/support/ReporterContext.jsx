import React, { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "react-hot-toast";
import { recordPage } from "./diagnostics";
import { capturePage, captureDisplayFrame, captureErrorMessage, startRecording } from "./capture";
import { MAX_FILE_BYTES, MAX_FILES, MAX_RECORDING_SEC, moduleForPath } from "./utils";

const ReportComposer = lazy(() => import("./components/ReportComposer"));
const CaptureBar = lazy(() => import("./components/CaptureBar"));
const Annotator = lazy(() => import("./components/Annotator"));

/*
 * The Support reporter lives in the dashboard layout, above the pages, so a
 * half-written report survives moving around the CRM: the person can leave
 * the form, go to the page with the problem, take a screenshot or record
 * their screen while they reproduce it, and come back to the same draft.
 */

const ReporterContext = createContext(null);

let nextId = 1;

const blankDraft = (type = "bug", origin = null) => ({
  type,
  title: "",
  description: "",
  steps: "",
  expected: "",
  frequency: "",
  impact: "medium",
  module: origin ? moduleForPath(origin.path) : "other",
  isPrivate: false,
  includeContext: true,
  attachments: [],
});

const kindForFile = (file) => {
  const t = file.type || "";
  if (t.startsWith("image/")) return "image";
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  return "file";
};

export const isDraftEmpty = (draft) =>
  !draft || (!draft.title.trim() && !draft.description.trim() && !draft.steps.trim() && !draft.attachments.length);

export const SupportReporterProvider = ({ children }) => {
  const location = useLocation();
  const [draft, setDraft] = useState(null);
  const [composerOpen, setComposerOpen] = useState(false);
  // null | "pick" (choose a page to screenshot) | "capturing" | "recording"
  const [mode, setMode] = useState(null);
  const [annotateId, setAnnotateId] = useState(null);
  const [recordingSince, setRecordingSince] = useState(null);
  const recordingRef = useRef(null);
  const originRef = useRef(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // The last page that was not Support: where the problem probably is
  useEffect(() => {
    const path = location.pathname || "/";
    recordPage(path);
    if (!path.startsWith("/support")) originRef.current = { path, title: document.title };
  }, [location.pathname]);

  // Blob previews are freed when the draft is thrown away
  const revoke = (attachments = []) => attachments.forEach((a) => a.url && URL.revokeObjectURL(a.url));

  const updateDraft = useCallback((patch) => {
    setDraft((prev) => ({ ...(prev || blankDraft()), ...(typeof patch === "function" ? patch(prev) : patch) }));
  }, []);

  const openComposer = useCallback((type) => {
    setDraft((prev) => {
      if (prev && !isDraftEmpty(prev)) return type && prev.type !== type && !prev.title ? { ...prev, type } : prev;
      return blankDraft(type || prev?.type || "bug", originRef.current);
    });
    setComposerOpen(true);
  }, []);

  const closeComposer = useCallback(() => setComposerOpen(false), []);

  const discardDraft = useCallback(() => {
    revoke(draftRef.current?.attachments);
    setDraft(null);
    setComposerOpen(false);
  }, []);

  const addAttachment = useCallback(
    ({ blob, kind, name, durationSec = 0 }) => {
      const current = draftRef.current?.attachments || [];
      if (current.length >= MAX_FILES) {
        toast.error(`You can attach up to ${MAX_FILES} files`);
        return null;
      }
      if (blob.size > MAX_FILE_BYTES) {
        toast.error(`${name || "That file"} is larger than 50 MB`);
        return null;
      }
      const id = `a${nextId++}`;
      const attachment = { id, blob, kind, name, durationSec, size: blob.size, mime: blob.type, url: URL.createObjectURL(blob) };
      updateDraft((prev) => ({ attachments: [...(prev?.attachments || []), attachment] }));
      return id;
    },
    [updateDraft]
  );

  const addFiles = useCallback(
    (fileList) => {
      for (const file of Array.from(fileList || [])) {
        addAttachment({ blob: file, kind: kindForFile(file), name: file.name });
      }
    },
    [addAttachment]
  );

  const removeAttachment = useCallback(
    (id) =>
      updateDraft((prev) => {
        const gone = prev?.attachments.find((a) => a.id === id);
        if (gone?.url) URL.revokeObjectURL(gone.url);
        return { attachments: (prev?.attachments || []).filter((a) => a.id !== id) };
      }),
    [updateDraft]
  );

  const replaceAttachment = useCallback(
    (id, blob) =>
      updateDraft((prev) => ({
        attachments: (prev?.attachments || []).map((a) => {
          if (a.id !== id) return a;
          if (a.url) URL.revokeObjectURL(a.url);
          return { ...a, blob, size: blob.size, mime: blob.type, url: URL.createObjectURL(blob), name: a.name.replace(/\.\w+$/, ".png") };
        }),
      })),
    [updateDraft]
  );

  /* ------------------------------ screenshot ------------------------------ */

  const startScreenshot = useCallback(() => {
    setComposerOpen(false);
    setMode("pick");
  }, []);

  const captureNow = useCallback(async () => {
    setMode("capturing");
    // Let the bar disappear from the screen before drawing it
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
    let blob = null;
    try {
      blob = await capturePage();
    } catch (error) {
      console.warn("Page capture failed, asking the browser instead", error);
      try {
        toast("Choose this tab in the browser's sharing window to take the screenshot.", { duration: 5000 });
        blob = await captureDisplayFrame();
      } catch (fallbackError) {
        toast.error(captureErrorMessage(fallbackError, "screenshot"));
      }
    }
    setMode(null);
    if (blob) {
      const page = (window.location.pathname || "page").split("/").filter(Boolean).join("-") || "dashboard";
      const id = addAttachment({ blob, kind: "screenshot", name: `screenshot-${page}.png` });
      // Straight into mark-up: circle the problem, hide private numbers
      if (id) setAnnotateId(id);
      else setComposerOpen(true);
    } else {
      setComposerOpen(true);
    }
  }, [addAttachment]);

  /* ------------------------------- recording ------------------------------ */

  const finishRecording = useCallback(
    async (cancel = false) => {
      const rec = recordingRef.current;
      if (!rec) return;
      recordingRef.current = null;
      const { blob, durationSec } = await (cancel ? rec.cancel() : rec.stop());
      setMode(null);
      setRecordingSince(null);
      if (blob) {
        addAttachment({ blob, kind: "recording", name: `screen-recording-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}`, durationSec });
        toast.success("Recording added to your report");
      }
      setComposerOpen(true);
    },
    [addAttachment]
  );

  const startScreenRecording = useCallback(
    async ({ withMic = true } = {}) => {
      if ((draftRef.current?.attachments || []).length >= MAX_FILES) {
        toast.error(`You can attach up to ${MAX_FILES} files`);
        return;
      }
      try {
        const rec = await startRecording({ kind: "screen", withMic });
        recordingRef.current = rec;
        rec.onEnded(() => finishRecording(false));
        if (withMic && rec.micDenied) toast("Microphone blocked: recording the screen without your voice.", { icon: "🎙️" });
        setComposerOpen(false);
        setRecordingSince(rec.startedAt);
        setMode("recording");
      } catch (error) {
        toast.error(captureErrorMessage(error, "recording"));
      }
    },
    [finishRecording]
  );

  // Hard stop at the time limit, so the file stays under 50 MB
  useEffect(() => {
    if (mode !== "recording" || !recordingSince) return undefined;
    const left = MAX_RECORDING_SEC * 1000 - (Date.now() - recordingSince);
    const timer = setTimeout(() => {
      toast("Recording stopped at the 3 minute limit.");
      finishRecording(false);
    }, Math.max(0, left));
    return () => clearTimeout(timer);
  }, [mode, recordingSince, finishRecording]);

  // Never leave a camera/screen light on after a reload or logout
  useEffect(() => () => recordingRef.current?.cancel(), []);

  const cancelCapture = useCallback(() => {
    if (mode === "recording") finishRecording(true);
    else {
      setMode(null);
      setComposerOpen(true);
    }
  }, [mode, finishRecording]);

  const openAnnotator = useCallback((id) => {
    setComposerOpen(false);
    setAnnotateId(id);
  }, []);

  const closeAnnotator = useCallback(
    (blob) => {
      if (blob && annotateId) replaceAttachment(annotateId, blob);
      setAnnotateId(null);
      setComposerOpen(true);
    },
    [annotateId, replaceAttachment]
  );

  const value = useMemo(
    () => ({
      draft,
      hasDraft: !isDraftEmpty(draft),
      composerOpen,
      mode,
      recordingSince,
      origin: originRef.current,
      openComposer,
      closeComposer,
      discardDraft,
      updateDraft,
      addFiles,
      addAttachment,
      removeAttachment,
      startScreenshot,
      captureNow,
      startScreenRecording,
      stopRecording: () => finishRecording(false),
      cancelCapture,
      openAnnotator,
    }),
    [draft, composerOpen, mode, recordingSince, openComposer, closeComposer, discardDraft, updateDraft, addFiles, addAttachment, removeAttachment, startScreenshot, captureNow, startScreenRecording, finishRecording, cancelCapture, openAnnotator]
  );

  const annotating = annotateId ? draft?.attachments.find((a) => a.id === annotateId) : null;

  return (
    <ReporterContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        {composerOpen && draft && <ReportComposer />}
        {mode && <CaptureBar />}
        {annotating && <Annotator src={annotating.url} onDone={closeAnnotator} />}
      </Suspense>
    </ReporterContext.Provider>
  );
};

export const useSupportReporter = () => useContext(ReporterContext);
