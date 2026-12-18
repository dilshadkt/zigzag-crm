import React, { useEffect, useState } from "react";
import { FiAlertCircle, FiDownload, FiFileText, FiLoader } from "react-icons/fi";
import { MediaView } from "../support/components/Media";
import { taskCommentsApi } from "./api";
import { formatBytes } from "./utils";

// Fetched files are kept for the session (newest few), so reopening is instant
const cache = new Map();
const CACHE_LIMIT = 24;

const loadFile = (commentId, file) => {
  const key = String(file._id);
  if (!cache.has(key)) {
    const promise = taskCommentsApi.fileBlob(commentId, file._id).then((blob) => URL.createObjectURL(blob));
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

const isMedia = (kind) => ["image", "screenshot", "video", "audio", "voice"].includes(kind);

/** A document: a row that downloads it when clicked. */
const DocumentRow = ({ commentId, file }) => {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const url = await loadFile(commentId, file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={download}
      className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-blue-200 hover:bg-blue-50/40"
    >
      <FiFileText className="h-5 w-5 shrink-0 text-slate-400" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-slate-700">{file.name}</span>
        <span className={`block text-[10px] ${failed ? "text-rose-500" : "text-slate-400"}`}>
          {failed ? "Could not download. Try again." : formatBytes(file.size)}
        </span>
      </span>
      {busy ? <FiLoader className="h-4 w-4 animate-spin text-slate-400" /> : <FiDownload className="h-4 w-4 text-slate-400" />}
    </button>
  );
};

/** A picture, video or audio: fetched with the person's login, then shown. */
const MediaFile = ({ commentId, file }) => {
  const [state, setState] = useState({ url: null, error: false });
  useEffect(() => {
    let alive = true;
    loadFile(commentId, file)
      .then((url) => alive && setState({ url, error: false }))
      .catch(() => alive && setState({ url: null, error: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commentId, file._id]);

  if (!state.url) {
    return (
      <div className="flex h-[150px] flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
        {state.error ? <FiAlertCircle className="h-5 w-5 text-rose-400" /> : <FiLoader className="h-5 w-5 animate-spin" />}
        <p className="px-3 text-center text-[11px] font-medium">{state.error ? "Could not load this file" : "Loading…"}</p>
      </div>
    );
  }
  return (
    <MediaView
      url={state.url}
      kind={file.kind === "voice" ? "audio" : file.kind}
      name={file.name}
      size={file.size}
      durationSec={file.durationSec}
      compact
      actions={
        <a href={state.url} download={file.name} className="rounded-md p-1 text-slate-400 hover:text-blue-600" aria-label="Download">
          <FiDownload className="h-3.5 w-3.5" />
        </a>
      }
    />
  );
};

const CommentFiles = ({ commentId, files }) => {
  if (!files?.length) return null;
  const media = files.filter((f) => isMedia(f.kind));
  const documents = files.filter((f) => !isMedia(f.kind));
  return (
    <div className="mt-2 space-y-2">
      {media.length > 0 && (
        <div className={`grid gap-2 ${media.length > 1 ? "grid-cols-2" : "grid-cols-1 max-w-[280px]"}`}>
          {media.map((file) => (
            <MediaFile key={file._id} commentId={commentId} file={file} />
          ))}
        </div>
      )}
      {documents.map((file) => (
        <DocumentRow key={file._id} commentId={commentId} file={file} />
      ))}
    </div>
  );
};

export default CommentFiles;
