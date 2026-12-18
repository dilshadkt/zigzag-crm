import { format, isToday, isYesterday } from "date-fns";

export const personName = (p) => `${p?.firstName || ""} ${p?.lastName || ""}`.trim() || "Someone";

export const idOf = (value) => String(value?._id || value || "");

/** "Today", "Yesterday" or "Mon, 14 Dec 2026", for the lines between days. */
export const dayLabel = (date) => {
  const d = new Date(date);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEE, d MMM yyyy");
};

export const MAX_FILES = 6;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

// What the server accepts (services/taskComments/rules.js)
const EXTENSIONS = [
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".webm", ".mp4", ".mov", ".mp3", ".m4a", ".ogg", ".wav",
  ".pdf", ".txt", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".ppt", ".pptx", ".zip",
];
export const ACCEPT = EXTENSIONS.join(",");

/** The kind to send for a picked file, or null when the server would refuse it. */
export const kindOfFile = (file, preferred) => {
  const type = String(file?.type || "");
  const name = String(file?.name || "").toLowerCase();
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  if (type.startsWith("image/")) return preferred === "screenshot" ? "screenshot" : "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  if (ext && EXTENSIONS.includes(ext)) return "file";
  return null;
};

export const formatBytes = (n = 0) => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};
