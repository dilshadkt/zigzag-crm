import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiDownload, FiFileText, FiMic, FiVideo, FiImage, FiMonitor, FiX, FiLoader, FiAlertCircle } from "react-icons/fi";
import { supportApi } from "../api";
import { formatBytes, formatDuration } from "../utils";

export const KIND_META = {
  screenshot: { label: "Screenshot", icon: FiMonitor },
  recording: { label: "Screen recording", icon: FiVideo },
  voice: { label: "Voice note", icon: FiMic },
  image: { label: "Image", icon: FiImage },
  video: { label: "Video", icon: FiVideo },
  audio: { label: "Audio", icon: FiMic },
  file: { label: "File", icon: FiFileText },
};

const isImage = (kind) => kind === "screenshot" || kind === "image";
const isVideo = (kind) => kind === "recording" || kind === "video";
const isAudio = (kind) => kind === "voice" || kind === "audio";

/**
 * Browsers save recordings without a length, so the player shows no
 * duration and cannot seek. Jumping to the end once makes it work it out.
 */
const fixDuration = (event) => {
  const el = event.currentTarget;
  if (el.duration === Infinity || Number.isNaN(el.duration)) {
    const reset = () => {
      el.removeEventListener("timeupdate", reset);
      el.currentTime = 0;
    };
    el.addEventListener("timeupdate", reset);
    el.currentTime = 1e101;
  }
};

/** Full-screen picture viewer. */
export const Lightbox = ({ url, name, onClose }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[10030] bg-slate-900/90 backdrop-blur-sm flex flex-col" onClick={onClose}>
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <p className="text-sm font-semibold truncate">{name}</p>
        <div className="flex items-center gap-2">
          <a
            href={url}
            download={name}
            onClick={(e) => e.stopPropagation()}
            className="h-9 w-9 flex items-center justify-center rounded-xl hover:bg-white/10"
            aria-label="Download"
          >
            <FiDownload className="w-4 h-4" />
          </a>
          <button type="button" onClick={onClose} className="h-9 w-9 flex items-center justify-center rounded-xl hover:bg-white/10" aria-label="Close">
            <FiX className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto flex items-center justify-center p-4">
        <img src={url} alt={name} onClick={(e) => e.stopPropagation()} className="max-w-full max-h-full rounded-lg shadow-2xl" />
      </div>
    </div>,
    document.body
  );
};

/**
 * Shows one attachment from a URL the page already has (a draft blob or a
 * fetched file). Pictures open large on click; recordings and voice notes play.
 */
export const MediaView = ({ url, kind, name, size, durationSec, compact = false, actions = null }) => {
  const [zoom, setZoom] = useState(false);
  const meta = KIND_META[kind] || KIND_META.file;
  const caption = [meta.label, durationSec ? formatDuration(durationSec) : "", size ? formatBytes(size) : ""].filter(Boolean).join(" · ");

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex flex-col">
      {isImage(kind) && (
        <button type="button" onClick={() => setZoom(true)} className="block bg-white">
          <img src={url} alt={name} className={`w-full object-cover object-top ${compact ? "h-28" : "h-40"}`} />
        </button>
      )}
      {isVideo(kind) && (
        <video src={url} controls preload="metadata" onLoadedMetadata={fixDuration} className={`w-full bg-black ${compact ? "h-28" : "h-44"}`} />
      )}
      {isAudio(kind) && (
        <div className="px-2 pt-3">
          <audio src={url} controls preload="metadata" onLoadedMetadata={fixDuration} className="w-full h-9" />
        </div>
      )}
      {!isImage(kind) && !isVideo(kind) && !isAudio(kind) && (
        <a href={url} download={name} className={`flex items-center justify-center bg-white text-slate-400 ${compact ? "h-28" : "h-32"}`}>
          <FiFileText className="w-8 h-8" />
        </a>
      )}
      <div className="flex items-center gap-2 px-2.5 py-2">
        <meta.icon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold text-slate-700" title={name}>{name}</p>
          <p className="truncate text-[10px] text-slate-400">{caption}</p>
        </div>
        {actions}
      </div>
      {zoom && <Lightbox url={url} name={name} onClose={() => setZoom(false)} />}
    </div>
  );
};

// Fetched files are kept for the session (newest few), so reopening is instant
const cache = new Map();
const CACHE_LIMIT = 12;
const loadFile = (requestId, file) => {
  const key = String(file._id);
  if (!cache.has(key)) {
    const promise = supportApi.fileBlob(requestId, file._id).then((blob) => URL.createObjectURL(blob));
    promise.catch(() => cache.delete(key));
    cache.set(key, promise);
    if (cache.size > CACHE_LIMIT) {
      const [oldestKey, oldest] = cache.entries().next().value;
      cache.delete(oldestKey);
      oldest.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    }
  }
  return cache.get(key);
};

/** A saved attachment: fetched with the person's login, then shown. */
export const SecureMedia = ({ requestId, file, compact }) => {
  const [state, setState] = useState({ url: null, error: false });

  useEffect(() => {
    let alive = true;
    setState({ url: null, error: false });
    loadFile(requestId, file)
      .then((url) => alive && setState({ url, error: false }))
      .catch(() => alive && setState({ url: null, error: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, file._id]);

  if (!state.url) {
    const meta = KIND_META[file.kind] || KIND_META.file;
    return (
      <div className={`rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-1.5 text-slate-400 ${compact ? "h-[150px]" : "h-[190px]"}`}>
        {state.error ? <FiAlertCircle className="w-5 h-5 text-rose-400" /> : <FiLoader className="w-5 h-5 animate-spin" />}
        <p className="text-[11px] font-medium px-3 text-center">
          {state.error ? "Could not load this file" : `Loading ${meta.label.toLowerCase()}…`}
        </p>
      </div>
    );
  }

  return (
    <MediaView
      url={state.url}
      kind={file.kind}
      name={file.name}
      size={file.size}
      durationSec={file.durationSec}
      compact={compact}
      actions={
        <a href={state.url} download={file.name} className="p-1 rounded-md text-slate-400 hover:text-blue-600" aria-label="Download">
          <FiDownload className="w-3.5 h-3.5" />
        </a>
      }
    />
  );
};
