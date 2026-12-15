/**
 * Screenshots, screen recordings and voice notes for Support reports.
 * Everything stays in the browser as a Blob until the report is sent.
 */

const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export const canRecordScreen = () =>
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined" &&
  Boolean(navigator.mediaDevices?.getDisplayMedia);

export const canRecordAudio = () =>
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined" &&
  Boolean(navigator.mediaDevices?.getUserMedia);

const canvasToBlob = (canvas, type = "image/png", quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not save the image"))), type, quality)
  );

/**
 * Draws what is on screen now, without any permission prompt. Elements
 * marked data-support-ignore (the capture bar) are left out.
 */
export const capturePage = async () => {
  const { domToCanvas } = await import("modern-screenshot");
  const body = document.body;
  const background =
    getComputedStyle(document.querySelector("main") || body).backgroundColor ||
    getComputedStyle(body).backgroundColor ||
    "#ffffff";
  const canvas = await domToCanvas(body, {
    width: window.innerWidth,
    height: window.innerHeight,
    scale: Math.min(window.devicePixelRatio || 1, 1.5),
    backgroundColor: background,
    timeout: 15000,
    filter: (node) => !(node instanceof Element && node.hasAttribute("data-support-ignore")),
    // Pictures from other sites that refuse to be read become blank, not errors
    fetch: { placeholderImage: TRANSPARENT_PIXEL },
  });
  return canvasToBlob(canvas);
};

/**
 * Fallback screenshot through the browser's own screen sharing: exact, but
 * the browser asks which tab or window to share first.
 */
export const captureDisplayFrame = async () => {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: "browser" },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
  });
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    // Let the first real frame arrive
    await new Promise((r) => setTimeout(r, 350));
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    return canvasToBlob(canvas);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
};

const VIDEO_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
const AUDIO_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

const pickType = (list) => list.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || "";

/** File extension for a recorded or captured blob. */
export const extensionFor = (mime = "", kind = "") => {
  const m = mime.toLowerCase();
  if (m.includes("png")) return ".png";
  if (m.includes("jpeg") || m.includes("jpg")) return ".jpg";
  if (m.includes("webp")) return ".webp";
  if (m.includes("gif")) return ".gif";
  if (m.includes("pdf")) return ".pdf";
  if (m.includes("webm")) return ".webm";
  if (m.includes("ogg")) return ".ogg";
  if (m.includes("mpeg")) return ".mp3";
  if (m.includes("wav")) return ".wav";
  if (m.includes("quicktime")) return ".mov";
  if (m.includes("mp4")) return kind === "voice" || m.startsWith("audio") ? ".m4a" : ".mp4";
  return "";
};

/**
 * Starts recording. kind "screen": the screen/tab the person picks, plus the
 * microphone when withMic. kind "voice": microphone only.
 * Returns { stop(), cancel(), done, startedAt, micDenied, stream, onEnded }.
 * `done` resolves with { blob, durationSec } (blob null when cancelled).
 */
export const startRecording = async ({ kind, withMic = true }) => {
  let display = null;
  let mic = null;
  let micDenied = false;

  if (kind === "screen") {
    display = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 15, max: 24 }, width: { max: 1920 }, height: { max: 1080 } },
      audio: false,
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      surfaceSwitching: "include",
    });
    if (withMic) {
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch {
        micDenied = true;
      }
    }
  } else {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  }

  const tracks = [...(display?.getVideoTracks() || []), ...(mic?.getAudioTracks() || [])];
  const stream = new MediaStream(tracks);
  const stopTracks = () => {
    display?.getTracks().forEach((t) => t.stop());
    mic?.getTracks().forEach((t) => t.stop());
  };

  const mimeType = pickType(kind === "screen" ? VIDEO_TYPES : AUDIO_TYPES);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      // About 9 MB a minute for the screen, so 3 minutes stays well under 50 MB
      ...(kind === "screen" ? { videoBitsPerSecond: 1_200_000 } : {}),
      audioBitsPerSecond: 64_000,
    });
  } catch (error) {
    stopTracks();
    throw error;
  }

  const chunks = [];
  let cancelled = false;
  let endedCallback = null;
  const startedAt = Date.now();
  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  recorder.ondataavailable = (event) => {
    if (event.data?.size) chunks.push(event.data);
  };
  recorder.onstop = () => {
    stopTracks();
    const durationSec = (Date.now() - startedAt) / 1000;
    if (cancelled || !chunks.length) {
      resolveDone({ blob: null, durationSec });
      return;
    }
    const type = (recorder.mimeType || mimeType || (kind === "screen" ? "video/webm" : "audio/webm")).split(";")[0];
    resolveDone({ blob: new Blob(chunks, { type }), durationSec });
  };

  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
    return done;
  };

  // The person pressed the browser's own "Stop sharing"
  display?.getVideoTracks()[0]?.addEventListener("ended", () => {
    if (recorder.state !== "inactive") {
      stop();
      endedCallback?.();
    }
  });

  recorder.start(1000);

  return {
    stop,
    cancel: () => {
      cancelled = true;
      return stop();
    },
    done,
    startedAt,
    micDenied,
    stream,
    onEnded: (cb) => {
      endedCallback = cb;
    },
  };
};

/** A message for the person when capture fails. */
export const captureErrorMessage = (error, what = "recording") => {
  const name = error?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return what === "voice"
      ? "Microphone access was blocked. Allow the microphone for this site in the browser's address bar."
      : "Screen sharing was cancelled or blocked.";
  }
  if (name === "NotFoundError") return "No microphone was found.";
  if (name === "NotReadableError") return "The microphone or screen is being used by another app.";
  return error?.message || `The ${what} could not start.`;
};
