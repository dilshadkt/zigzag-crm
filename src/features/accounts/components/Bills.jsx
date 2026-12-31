import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import BillsUpload from "./BillsUpload";
import { FiChevronLeft, FiChevronRight, FiExternalLink, FiFileText, FiX } from "react-icons/fi";

const nameOf = (file) => file.name || "Bill";
// Older files may have no saved type, so the name and link are checked too
const typeOf = (file) => {
  const mime = file.mimeType || "";
  const path = `${file.name || ""} ${(file.url || "").split(/[?#]/)[0]}`;
  if (mime.startsWith("image/") || (!mime && /\.(jpe?g|png|gif|webp|bmp|avif)\b/i.test(path))) return "image";
  if (mime === "application/pdf" || (!mime && /\.pdf\b/i.test(path))) return "pdf";
  return "file";
};
// Only web links are shown or opened
const safeUrl = (file) => (/^https?:\/\//i.test(file?.url || "") ? file.url : undefined);

const navCls = "absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/70 text-white flex items-center justify-center hover:bg-slate-900 disabled:opacity-30";
const iconCls = "w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/10";

/** Full-screen view of an expense's bills. `index` is the one shown; null keeps it closed. */
export const BillViewer = ({ files = [], index, onIndex, onClose }) => {
  const file = index === null || index === undefined ? null : files[index];
  const open = Boolean(file);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [file?.url]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        // The drawer behind also closes on Escape; only the viewer should
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      else if (e.key === "ArrowRight" && index < files.length - 1) onIndex(index + 1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, index, files.length, onIndex, onClose]);

  if (!file) return null;
  const type = typeOf(file);
  const url = safeUrl(file);
  return createPortal(
    <div className="fixed inset-0 z-[10030] bg-slate-900/90 flex flex-col" role="dialog" aria-modal="true" aria-label={`Bill: ${nameOf(file)}`} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <p className="text-sm font-semibold truncate">
          {nameOf(file)}
          {files.length > 1 && <span className="ml-2 font-normal text-slate-300">{index + 1} of {files.length}</span>}
        </p>
        <div className="flex items-center gap-1 shrink-0">
          <a href={url} target="_blank" rel="noreferrer" className={iconCls} title="Open in a new tab" aria-label="Open in a new tab"><FiExternalLink /></a>
          <button type="button" onClick={onClose} className={iconCls} aria-label="Close bill"><FiX className="w-5 h-5" /></button>
        </div>
      </div>
      <div className="relative flex-1 min-h-0">
        <div className="h-full flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
          {type === "image" && !broken && url ? (
            <img src={url} alt={nameOf(file)} onError={() => setBroken(true)} className="max-w-full max-h-full object-contain rounded-lg bg-white" />
          ) : type === "pdf" && url ? (
            <iframe src={url} title={nameOf(file)} className="w-full h-full max-w-5xl rounded-lg bg-white" />
          ) : (
            <div className="text-center text-slate-200 text-sm">
              <FiFileText className="w-10 h-10 mx-auto mb-3" />
              <p>This file can&apos;t be previewed here.</p>
              {url && <a href={url} target="_blank" rel="noreferrer" className="inline-block mt-2 font-semibold underline">Open it in a new tab</a>}
            </div>
          )}
        </div>
        {files.length > 1 && (
          <>
            <button type="button" className={`${navCls} left-3`} disabled={index === 0} onClick={() => onIndex(index - 1)} aria-label="Previous bill"><FiChevronLeft /></button>
            <button type="button" className={`${navCls} right-3`} disabled={index === files.length - 1} onClick={() => onIndex(index + 1)} aria-label="Next bill"><FiChevronRight /></button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

const BillTile = ({ file, onOpen, onRemove }) => {
  const [broken, setBroken] = useState(false);
  const url = safeUrl(file);
  const showImage = typeOf(file) === "image" && url && !broken;
  return (
    <li className="relative rounded-xl border border-slate-200 bg-white overflow-hidden">
      <button type="button" onClick={onOpen} className="block w-full text-left hover:bg-slate-50" aria-label={`View ${nameOf(file)}`}>
        <span className="flex h-32 items-center justify-center bg-slate-50 text-slate-400">
          {showImage ? (
            <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} className="w-full h-full object-cover object-top" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-[11px] font-semibold"><FiFileText className="w-7 h-7" />{typeOf(file) === "pdf" ? "PDF" : "File"}</span>
          )}
        </span>
        <span className="block px-2.5 py-2 text-[11px] font-semibold text-slate-700 truncate" title={nameOf(file)}>{nameOf(file)}</span>
      </button>
      {onRemove && (
        <button type="button" onClick={onRemove} className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-white/90 border border-slate-200 text-slate-500 hover:text-red-500 flex items-center justify-center" aria-label={`Remove ${nameOf(file)}`}><FiX className="w-3.5 h-3.5" /></button>
      )}
    </li>
  );
};

/** The bills as pictures; a click opens one large. */
export const BillTiles = ({ files = [], onRemove }) => {
  const [index, setIndex] = useState(null);
  if (!files.length) return null;
  return (
    <>
      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {files.map((file, i) => (
          <BillTile key={file.url} file={file} onOpen={() => setIndex(i)} onRemove={onRemove ? () => onRemove(i) : undefined} />
        ))}
      </ul>
      <BillViewer files={files} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
    </>
  );
};

/** A small picture of a bill. `livePdf` draws a PDF's first page, for forms that show only a few. */
const BillThumb = ({ file, livePdf }) => {
  const [broken, setBroken] = useState(false);
  const url = safeUrl(file);
  const type = typeOf(file);
  if (type === "image" && url && !broken) {
    return <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} className="w-full h-full object-cover object-top" />;
  }
  // Phones mostly can't draw a PDF inside a page; they get the icon
  if (livePdf && type === "pdf" && url && navigator.pdfViewerEnabled) {
    return <iframe src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`} title="" tabIndex={-1} aria-hidden="true" className="w-[400%] h-[400%] origin-top-left scale-25 pointer-events-none bg-white" />;
  }
  return (
    <span className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-[9px] font-bold">
      <FiFileText className="w-4 h-4" />{type === "pdf" ? "PDF" : "File"}
    </span>
  );
};

/**
 * The bills of a form, for the Drawer's `pinned` slot: always on screen with a preview of
 * each file and the button to add more. A click opens one large.
 */
export const BillsBar = ({ files = [], onAdd, onRemove, onBusy, max, label = "Receipts & bills" }) => {
  const [index, setIndex] = useState(null);
  return (
    <div role="group" aria-label={label}>
      <p className="text-xs font-semibold text-slate-600 mb-1.5">{label}</p>
      <ul className="flex gap-2 overflow-x-auto">
        {files.map((file, i) => (
          <li key={file.url} className="relative shrink-0 w-24 h-24 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <BillThumb file={file} livePdf />
            <button type="button" onClick={() => setIndex(i)} className="absolute inset-0 rounded-xl hover:bg-slate-900/10" title={nameOf(file)} aria-label={`View ${nameOf(file)}`} />
            <button type="button" onClick={() => onRemove(i)} className="absolute top-1 right-1 w-6 h-6 rounded-lg bg-white/90 border border-slate-200 text-slate-500 hover:text-red-500 flex items-center justify-center" aria-label={`Remove ${nameOf(file)}`}><FiX className="w-3.5 h-3.5" /></button>
          </li>
        ))}
        <li className={files.length ? "shrink-0" : "flex-1"}>
          <BillsUpload
            onAdd={onAdd}
            onBusy={onBusy}
            disabled={Boolean(max) && files.length >= max}
            label={files.length ? "Add more" : "Attach a photo or PDF"}
            className={`${files.length ? "w-24 flex-col" : "w-full"} h-24 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white text-xs font-semibold text-[#3F8CFF] hover:bg-blue-50`}
          />
        </li>
      </ul>
      <BillViewer files={files} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
    </div>
  );
};

const SHOWN = 3;

/** Small previews of the bills in a list row. Opens them without opening the record. */
export const BillsChip = ({ files = [] }) => {
  const [index, setIndex] = useState(null);
  if (!files?.length) return null;
  return (
    <>
      <span className="mt-1 flex items-center gap-1">
        {files.slice(0, SHOWN).map((file, i) => (
          <button
            key={file.url}
            type="button"
            onClick={(e) => { e.stopPropagation(); setIndex(i); }}
            title={nameOf(file)}
            aria-label={`View ${nameOf(file)}`}
            className="w-10 h-10 shrink-0 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden hover:border-[#3F8CFF]"
          >
            <BillThumb file={file} />
          </button>
        ))}
        {files.length > SHOWN && (
          <button type="button" onClick={(e) => { e.stopPropagation(); setIndex(SHOWN); }} className="h-10 px-2 rounded-lg bg-blue-50 text-[#3F8CFF] text-[11px] font-semibold hover:bg-blue-100" aria-label={`View ${files.length - SHOWN} more bills`}>+{files.length - SHOWN}</button>
        )}
      </span>
      <BillViewer files={files} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
    </>
  );
};
