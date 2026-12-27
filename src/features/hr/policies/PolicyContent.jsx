import React, { useEffect, useState } from "react";
import { FiDownload, FiExternalLink, FiFileText } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { fetchPolicyBlob, openHrFile } from "../api/hrApi";
import { btnSmall } from "../../accounts/components/ui";
import { errorMessage, fmtSize } from "../utils";

const INLINE = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"];

/**
 * The text of a policy or notice, and its file shown inside the page (PDF and
 * images), so people can read it before they acknowledge it.
 * `fileUrl` is the HR API path of the file, e.g. /my/policies/<id>/file.
 */
const PolicyContent = ({ body, file, fileUrl, version }) => {
  const [preview, setPreview] = useState({ url: "", type: "", loading: false, failed: false });
  const fileStamp = file ? `${file.fileName}|${file.uploadedAt || ""}` : "";

  useEffect(() => {
    if (!fileStamp || !fileUrl) return undefined;
    let blobUrl = "";
    let cancelled = false;
    setPreview({ url: "", type: "", loading: true, failed: false });
    fetchPolicyBlob(fileUrl)
      .then((blob) => {
        if (cancelled) return;
        if (!INLINE.includes(blob.type)) {
          setPreview({ url: "", type: blob.type, loading: false, failed: false });
          return;
        }
        blobUrl = URL.createObjectURL(blob);
        setPreview({ url: blobUrl, type: blob.type, loading: false, failed: false });
      })
      .catch(() => !cancelled && setPreview({ url: "", type: "", loading: false, failed: true }));
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
    // Load again when the file or the version changes
  }, [fileUrl, fileStamp, version]);

  const open = (download) =>
    openHrFile(fileUrl + (download ? "?download=1" : ""), { download, fileName: file?.fileName }).catch((e) => toast.error(errorMessage(e)));

  return (
    <div className="space-y-4">
      {body && (
        <div className="rounded-xl border border-slate-100 bg-white p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap break-words" data-testid="policy-body">
          {body}
        </div>
      )}
      {file && (
        <div className="rounded-xl border border-slate-100 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <FiFileText className="shrink-0 text-slate-400" />
              <span className="truncate text-sm font-semibold text-slate-700">{file.fileName}</span>
              {file.size ? <span className="text-[11px] text-slate-400 shrink-0">{fmtSize(file.size)}</span> : null}
            </div>
            <div className="flex gap-1.5">
              <button type="button" className={btnSmall} onClick={() => open(false)}>
                <FiExternalLink /> Open
              </button>
              <button type="button" className={btnSmall} onClick={() => open(true)}>
                <FiDownload /> Download
              </button>
            </div>
          </div>
          {preview.loading ? (
            <p className="p-6 text-center text-xs text-slate-400">Loading the file…</p>
          ) : preview.failed ? (
            <p className="p-6 text-center text-xs text-red-500">Couldn't load the file. Use Open or Download.</p>
          ) : preview.url && preview.type === "application/pdf" ? (
            <iframe title={file.fileName} src={preview.url} className="w-full h-[65vh] rounded-b-xl" />
          ) : preview.url ? (
            <img src={preview.url} alt={file.fileName} className="max-w-full mx-auto rounded-b-xl" />
          ) : (
            <p className="p-6 text-center text-xs text-slate-500">This file can't be shown here. Open or download it to read it.</p>
          )}
        </div>
      )}
      {!body && !file && <p className="text-sm text-slate-400">Nothing to read yet.</p>}
    </div>
  );
};

export default PolicyContent;
