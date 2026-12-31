import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { FiPaperclip } from "react-icons/fi";
import { uploadSingleFile } from "../../../api/service";
import { btnSmall } from "./ui";

/** Button that uploads bills (photos or PDFs) and hands them over as { url, name, mimeType }. */
export const BillsUpload = ({ onAdd, onBusy, disabled, label = "Attach bill", className = btnSmall }) => {
  const [uploading, setUploading] = useState(false);
  // A form closed mid-upload must not pass its file on to the next one opened
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const attach = async (files) => {
    if (!files.length) return;
    setUploading(true);
    onBusy?.(true);
    const added = [];
    for (const file of files) {
      const data = new FormData();
      data.append("file", file);
      const res = await uploadSingleFile(data);
      if (res.success && res.fileUrl) added.push({ url: res.fileUrl, name: res.originalName || file.name, mimeType: res.mimeType || file.type });
      else toast.error(`Could not upload ${file.name}`);
    }
    setUploading(false);
    onBusy?.(false);
    if (added.length && mounted.current) onAdd(added);
  };

  return (
    <label className={`${className} cursor-pointer ${disabled || uploading ? "opacity-50" : ""}`}>
      <FiPaperclip /> {uploading ? "Uploading…" : label}
      <input
        type="file"
        multiple
        className="hidden"
        accept="image/*,.pdf"
        disabled={disabled || uploading}
        onChange={(e) => { const files = [...e.target.files]; e.target.value = ""; attach(files); }}
      />
    </label>
  );
};

export default BillsUpload;
