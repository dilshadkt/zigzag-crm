import React, { useCallback, useEffect, useRef, useState } from "react";
import { FiImage, FiSend, FiTrash2, FiUploadCloud, FiX } from "react-icons/fi";
import { uploadSingleFile } from "../../../api/service";
import { formatBytes, imageToWebp } from "../../../lib/imageToWebp";

/*
 * Send an item to the client, with an optional small preview image.
 *
 * Why the image: work links (Google Drive in particular) are usually private, so
 * the client's browser cannot load a thumbnail from them. A small WebP copy that
 * we host ourselves always shows. Paste a screenshot (Ctrl+V), drop an image, or
 * choose one; it is shrunk to a light WebP before it is uploaded.
 *
 * Also used on already-sent items to add or change the preview.
 */
const SendToClientModal = ({
  isOpen,
  onClose,
  title,
  isSent = false,
  existingPreviewUrl = "",
  isSubmitting = false,
  onSubmit, // ({ previewUrl }) => void ; previewUrl: string = set, "" = clear, undefined = unchanged
}) => {
  const [picked, setPicked] = useState(null); // { file, url, width, height }
  const [removeExisting, setRemoveExisting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const clearPicked = useCallback(() => {
    setPicked((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearPicked();
      setRemoveExisting(false);
      setError("");
      setIsDragging(false);
    }
  }, [isOpen, clearPicked]);

  useEffect(() => () => picked?.url && URL.revokeObjectURL(picked.url), [picked]);

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;
      setError("");
      setIsProcessing(true);
      try {
        const result = await imageToWebp(file);
        setPicked((current) => {
          if (current?.url) URL.revokeObjectURL(current.url);
          return { ...result, url: URL.createObjectURL(result.file) };
        });
        setRemoveExisting(false);
      } catch (err) {
        setError(err.message || "Could not use that image");
      } finally {
        setIsProcessing(false);
      }
    },
    []
  );

  // Ctrl+V of a screenshot or copied image anywhere while the modal is open.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPaste = (event) => {
      const imageItem = Array.from(event.clipboardData?.items || []).find((item) =>
        item.type.startsWith("image/")
      );
      if (!imageItem) return;
      event.preventDefault();
      handleFile(imageItem.getAsFile());
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !isUploading && !isSubmitting) onClose();
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, handleFile, onClose, isUploading, isSubmitting]);

  if (!isOpen) return null;

  const shownUrl = picked?.url || (!removeExisting && existingPreviewUrl) || "";
  const busy = isProcessing || isUploading || isSubmitting;
  const nothingChanged = isSent && !picked && !removeExisting;

  const handleConfirm = async () => {
    setError("");
    let previewUrl;
    if (picked) {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", picked.file);
        const response = await uploadSingleFile(formData);
        if (!response?.success || !response.fileUrl) {
          throw new Error(response?.message || "Upload failed");
        }
        previewUrl = response.fileUrl;
      } catch (err) {
        setError(err.message || "Could not upload the preview. Please try again.");
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    } else if (removeExisting) {
      previewUrl = "";
    }
    onSubmit({ previewUrl });
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isSent ? "Client preview" : "Send to client"}
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">
              {isSent ? "Client preview" : "Send to client"}
            </h3>
            {title && <p className="mt-0.5 truncate text-sm text-slate-500">{title}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="-mr-1.5 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <p className="text-sm text-slate-600">
            Add a small preview of the work. Links such as Google Drive are private, so
            without it the client may only see a link.
          </p>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              handleFile(event.dataTransfer.files?.[0]);
            }}
            className={`mt-4 overflow-hidden rounded-xl border-2 border-dashed transition-colors ${
              isDragging ? "border-blue-400 bg-blue-50" : "border-slate-200 bg-slate-50"
            }`}
          >
            {shownUrl ? (
              <div className="flex items-center justify-center bg-slate-100 p-3">
                <img
                  src={shownUrl}
                  alt="Preview"
                  className="max-h-64 w-auto max-w-full rounded-lg object-contain"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
                className="flex w-full flex-col items-center gap-2 px-4 py-10 text-slate-400 transition-colors hover:text-blue-500"
              >
                {isProcessing ? (
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                ) : (
                  <FiUploadCloud className="h-8 w-8" />
                )}
                <span className="text-sm font-semibold text-slate-600">
                  Paste a screenshot, drop an image, or click to choose
                </span>
                <span className="text-xs">PNG, JPG or WebP · saved as a light WebP</span>
              </button>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              handleFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          {shownUrl && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <FiImage className="h-3.5 w-3.5" />
                {picked
                  ? `${picked.width}×${picked.height} · ${picked.file.type === "image/webp" ? "WebP" : "JPEG"} · ${formatBytes(picked.file.size)}`
                  : "Current preview"}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={busy}
                  className="font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (picked) clearPicked();
                    else setRemoveExisting(true);
                  }}
                  disabled={busy}
                  className="inline-flex items-center gap-1 font-semibold text-red-500 hover:text-red-600 disabled:opacity-50"
                >
                  <FiTrash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          )}

          {removeExisting && !picked && (
            <p className="mt-2 text-xs text-amber-600">The current preview will be removed.</p>
          )}
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-100 bg-slate-50/80 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy || nothingChanged}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading || isSubmitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              !isSent && <FiSend className="h-4 w-4" />
            )}
            {isUploading ? "Uploading..." : isSubmitting ? "Saving..." : isSent ? "Save preview" : picked ? "Send with preview" : "Send to client"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SendToClientModal;
