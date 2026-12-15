/**
 * Keeps the last few console errors, failed API calls and visited pages in
 * memory, so a bug report can say what went wrong without the reporter having
 * to know. Nothing is sent anywhere unless the person submits a report with
 * "Include technical details" ticked, and they can read it all first.
 *
 * Only paths are kept (no query strings, no request or response bodies).
 */

const MAX = 25;
const consoleErrors = [];
const failedRequests = [];
const recentPages = [];
let installed = false;

const push = (list, item, max = MAX) => {
  list.push(item);
  if (list.length > max) list.splice(0, list.length - max);
};

const toText = (value) => {
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const stripQuery = (url = "") => String(url).split("?")[0].split("#")[0];

export const recordError = (message) => {
  const text = String(message || "").slice(0, 600);
  if (!text) return;
  const last = consoleErrors[consoleErrors.length - 1];
  if (last?.message === text) return; // the same error in a loop counts once
  push(consoleErrors, { message: text, at: new Date().toISOString() });
};

export const recordPage = (path) => {
  const clean = stripQuery(path);
  if (!clean || recentPages[recentPages.length - 1]?.path === clean) return;
  push(recentPages, { path: clean, at: new Date().toISOString() }, 15);
};

/** Hooks into console.error, uncaught errors and the API client. Safe to call twice. */
export const installDiagnostics = (apiClient) => {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const original = console.error;
  console.error = (...args) => {
    try {
      recordError(args.map(toText).join(" "));
    } catch {
      /* never break logging */
    }
    original.apply(console, args);
  };

  window.addEventListener("error", (event) => {
    if (event?.message) recordError(`${event.message}${event.filename ? ` (${stripQuery(event.filename).split("/").pop()}:${event.lineno})` : ""}`);
  });
  window.addEventListener("unhandledrejection", (event) => {
    recordError(`Unhandled: ${toText(event?.reason)}`);
  });

  apiClient?.interceptors?.response?.use(
    (response) => response,
    (error) => {
      try {
        const config = error?.config || {};
        push(failedRequests, {
          method: String(config.method || "get").toUpperCase(),
          url: stripQuery(config.url),
          status: error?.response?.status || 0,
          message: String(error?.response?.data?.message || error?.message || "").slice(0, 300),
          at: new Date().toISOString(),
        });
      } catch {
        /* ignore */
      }
      return Promise.reject(error);
    }
  );
};

const browserOf = (ua) => {
  const tests = [
    [/Edg\/([\d.]+)/, "Edge"],
    [/OPR\/([\d.]+)/, "Opera"],
    [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"],
    [/Electron\/([\d.]+)/, "Desktop app (Electron)"],
    [/Chrome\/([\d.]+)/, "Chrome"],
    [/Firefox\/([\d.]+)/, "Firefox"],
    [/Version\/([\d.]+).*Safari/, "Safari"],
  ];
  for (const [re, name] of tests) {
    const m = ua.match(re);
    if (m) return `${name} ${m[1].split(".")[0]}`;
  }
  return "Unknown browser";
};

const osOf = (ua) => {
  if (/Windows NT 10/.test(ua)) return "Windows 10/11";
  if (/Windows/.test(ua)) return "Windows";
  if (/Android ([\d.]+)/.test(ua)) return `Android ${ua.match(/Android ([\d.]+)/)[1]}`;
  if (/iPhone|iPad|iPod/.test(ua)) return `iOS ${(ua.match(/OS ([\d_]+)/)?.[1] || "").replace(/_/g, ".")}`.trim();
  if (/Mac OS X/.test(ua)) return "macOS";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown";
};

/** Everything a report can carry about where and how it happened. */
export const collectContext = ({ pagePath, pageTitle } = {}) => {
  const ua = navigator.userAgent || "";
  const standalone = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const mobile = /Mobi|Android|iPhone|iPad/.test(ua);
  return {
    pageUrl: stripQuery(pagePath || window.location.pathname + (window.location.hash || "")),
    pageTitle: pageTitle || document.title || "",
    browser: browserOf(ua),
    os: osOf(ua),
    device: mobile ? "Phone / tablet" : "Computer",
    screen: `${window.screen?.width || 0}×${window.screen?.height || 0}`,
    viewport: `${window.innerWidth}×${window.innerHeight} @${Math.round((window.devicePixelRatio || 1) * 100) / 100}x`,
    language: navigator.language || "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    appVersion: window.desktop ? "Desktop app" : standalone ? "Installed app (PWA)" : "Browser",
    online: navigator.onLine !== false,
    userAgent: ua,
    consoleErrors: [...consoleErrors],
    failedRequests: [...failedRequests],
    recentPages: [...recentPages],
  };
};
