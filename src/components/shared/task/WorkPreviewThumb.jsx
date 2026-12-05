import React, { useEffect, useRef, useState } from "react";
import { FiExternalLink, FiFileText, FiLink, FiPlay } from "react-icons/fi";

/*
 * Thumbnail of the work a task / subtask produced, for cards where people decide
 * what to send to the client (Client Review).
 *
 * Where the work comes from, in order:
 *   1. the latest submitted work link (subtask workLinkHistory)
 *   2. the latest image / video attachment
 *   3. the latest other attachment (pdf, doc, link)
 * Links get a real thumbnail when one can be built without a third-party API:
 * direct image/video files, Google Drive files and YouTube videos. Anything else
 * shows a link tile with the site name.
 */

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|bmp|svg)(\?|#|$)/i;
const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;
const PDF_EXT = /\.pdf(\?|#|$)/i;

const safeUrl = (value) => {
  if (!value || typeof value !== "string") return null;
  try {
    return new URL(value.trim());
  } catch {
    return null;
  }
};

const getDriveFileId = (url) => {
  if (!url.hostname.includes("drive.google.com") && !url.hostname.includes("docs.google.com")) {
    return null;
  }
  const match = url.pathname.match(/\/d\/([^/]+)/);
  if (match) return match[1];
  return url.searchParams.get("id");
};

const getYouTubeId = (url) => {
  const host = url.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") return url.pathname.slice(1).split("/")[0] || null;
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.searchParams.get("v")) return url.searchParams.get("v");
    const match = url.pathname.match(/\/(shorts|embed|live)\/([^/?]+)/);
    if (match) return match[2];
  }
  return null;
};

const hostLabel = (url) => url.hostname.replace(/^www\./, "");

const describeLink = (href) => {
  const url = safeUrl(href);
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  const link = url.toString();

  if (IMAGE_EXT.test(url.pathname)) return { kind: "image", href: link, thumb: link };
  if (VIDEO_EXT.test(url.pathname)) return { kind: "video", href: link, src: link };
  if (PDF_EXT.test(url.pathname)) return { kind: "file", href: link, label: "PDF" };

  const driveId = getDriveFileId(url);
  if (driveId) {
    // Shows only when the file is viewable by the signed-in Google account;
    // otherwise the image fails and the link tile is shown instead.
    return {
      kind: "image",
      href: link,
      thumb: `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveId)}&sz=w400`,
      badge: "Drive",
      fallbackLabel: "Google Drive",
    };
  }
  if (url.hostname.includes("drive.google.com")) {
    return { kind: "link", href: link, label: "Drive folder" };
  }

  const youTubeId = getYouTubeId(url);
  if (youTubeId) {
    return {
      kind: "image",
      href: link,
      thumb: `https://i.ytimg.com/vi/${encodeURIComponent(youTubeId)}/mqdefault.jpg`,
      badge: "YouTube",
      isVideo: true,
      fallbackLabel: "YouTube",
    };
  }

  return { kind: "link", href: link, label: hostLabel(url) };
};

const describeAttachment = (attachment) => {
  const href = attachment?.preview;
  if (!href) return null;
  switch (attachment.type) {
    case "image":
      return { kind: "image", href, thumb: href };
    case "video":
      return { kind: "video", href, src: href };
    case "link":
      return describeLink(href);
    case "pdf":
      return { kind: "file", href, label: "PDF" };
    case "audio":
      return { kind: "file", href, label: "Audio" };
    default:
      return describeLink(href) || { kind: "file", href, label: "File" };
  }
};

const attachmentTime = (attachment) => {
  const value = attachment?.uploadedAt || attachment?.dateTime;
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(time) ? 0 : time;
};

// Preview derived from the work itself (latest work link, then attachments).
const getDerivedPreview = (task) => {
  const links = Array.isArray(task?.workLinkHistory)
    ? task.workLinkHistory.filter((entry) => entry?.link)
    : [];
  for (let i = links.length - 1; i >= 0; i -= 1) {
    const preview = describeLink(links[i].link);
    if (preview) return preview;
  }

  const attachments = Array.isArray(task?.attachments)
    ? task.attachments
        .map((attachment, index) => ({ attachment, index }))
        .filter(({ attachment }) => attachment?.preview)
        .sort(
          (a, b) =>
            attachmentTime(b.attachment) - attachmentTime(a.attachment) || b.index - a.index
        )
        .map(({ attachment }) => attachment)
    : [];

  const media = attachments.find((a) => a.type === "image" || a.type === "video");
  if (media) return describeAttachment(media);
  for (const attachment of attachments) {
    const preview = describeAttachment(attachment);
    if (preview) return preview;
  }
  return null;
};

/*
 * What to show for a task / subtask. An image the team uploaded for the client
 * (clientPreview, or previewImage on the portal) always wins, because it is
 * hosted by us and so never blocked the way a private Drive link is. Clicking
 * it still opens the real work when there is a link (staff), or the image itself.
 */
export const getWorkPreview = (task) => {
  const custom = task?.previewImage || task?.clientPreview?.url;
  const derived = getDerivedPreview(task);
  if (custom) {
    return {
      kind: "image",
      href: (!task?.previewImage && derived?.href) || custom,
      thumb: custom,
      custom: true,
    };
  }
  return derived;
};

// Mount the <video> only once the card is near the screen, so a long list does
// not start fetching every video at once.
const useNearScreen = () => {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  return [ref, near];
};

const Tile = ({ icon: Icon, label }) => (
  <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-50 px-1 text-slate-400">
    <Icon className="h-5 w-5" />
    <span className="max-w-full truncate text-[10px] font-semibold">{label}</span>
  </div>
);

// `fallback(preview)` lets a page draw its own tile when there is no real
// thumbnail (a plain link, a file, or an image that failed to load).
const WorkPreviewThumb = ({ preview, className = "", fallback }) => {
  const [failed, setFailed] = useState(false);
  const [ref, near] = useNearScreen();

  if (!preview) return null;

  let content;
  if (preview.kind === "image" && !failed) {
    content = (
      <img
        src={preview.thumb}
        alt="Work preview"
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    );
  } else if (preview.kind === "video" && !failed) {
    content = near ? (
      <video
        src={`${preview.src}#t=0.5`}
        muted
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    ) : (
      <div className="h-full w-full bg-slate-100" />
    );
  } else if (fallback) {
    content = fallback(preview);
  } else if (preview.kind === "file") {
    content = <Tile icon={FiFileText} label={preview.label} />;
  } else {
    content = (
      <Tile icon={FiLink} label={preview.fallbackLabel || preview.label || "Link"} />
    );
  }

  const showPlay = !failed && (preview.kind === "video" || preview.isVideo);

  return (
    <a
      ref={ref}
      href={preview.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      title="Open the work in a new tab"
      className={`group/work relative block shrink-0 overflow-hidden rounded-xl border border-gray-100 bg-slate-100 ${className}`}
    >
      {content}
      {showPlay && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
            <FiPlay className="ml-0.5 h-3.5 w-3.5" />
          </span>
        </span>
      )}
      {preview.badge && !failed && (
        <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/60 px-1 py-px text-[9px] font-semibold text-white">
          {preview.badge}
        </span>
      )}
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover/work:opacity-100">
        <FiExternalLink className="h-4 w-4" />
      </span>
    </a>
  );
};

export default WorkPreviewThumb;
