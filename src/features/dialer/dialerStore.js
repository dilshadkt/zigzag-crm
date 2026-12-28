import { useSyncExternalStore } from "react";

// One call at a time, kept outside React so any screen can start a call and the panel follows it
// from page to page. Times are timestamps (not counted ticks) and are saved for the tab, because a
// phone puts the browser to sleep, or reloads it, while the call is on.
const KEY = "leadDialerCall";
const EMPTY = { open: false, phase: "idle", number: "", lead: null, dialedAt: null, answeredAt: null, seconds: 0, answered: false };

const load = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    return saved && saved.phase && saved.phase !== "idle" ? { ...EMPTY, ...saved, open: true } : EMPTY;
  } catch {
    return EMPTY;
  }
};

let state = load();
let mounted = 0;
const listeners = new Set();

const set = (patch) => {
  state = { ...state, ...patch };
  try {
    if (state.phase === "idle") sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the call still works, it just will not survive a reload */
  }
  listeners.forEach((listener) => listener());
};

export const cleanNumber = (phone) => {
  const text = String(phone || "").trim();
  return `${text.startsWith("+") ? "+" : ""}${text.replace(/\D/g, "")}`;
};

const slimLead = (lead) =>
  lead && {
    _id: lead._id || lead.id,
    name: lead.contact?.name || lead.name || "Lead",
    phone: lead.contact?.phone || lead.phone || "",
    project: lead.project?._id || lead.project?.id || lead.project || null,
    projectName: lead.project?.name || "",
    statusId: String(lead.status?._id || lead.status?.id || lead.status || ""),
    statusName: lead.status?.name || "",
  };

/** The panel tells the store it is on screen; without it callers use a plain tel: link. */
export const registerDialer = () => {
  mounted += 1;
  return () => {
    mounted -= 1;
  };
};

const placeCall = (number) => {
  window.location.href = `tel:${number}`;
};

export const dialer = {
  open: () => set({ open: true }),
  close: () => set(state.phase === "idle" ? { ...EMPTY } : { open: false }),
  setNumber: (number) => set({ number, lead: null }),
  setLead: (lead) => set({ lead: slimLead(lead) }),
  call: () => {
    const number = cleanNumber(state.number);
    if (!number || state.phase !== "idle") return;
    set({ phase: "calling", number, dialedAt: Date.now(), answeredAt: null, seconds: 0, answered: false });
    placeCall(number);
  },
  answered: () => set({ phase: "talking", answeredAt: Date.now() }),
  // Ended without pressing Answered (usual on a phone): the time since dialling, ringing included
  end: () =>
    set({
      phase: "wrapup",
      answered: true,
      seconds: Math.max(0, Math.round((Date.now() - (state.answeredAt || state.dialedAt)) / 1000)),
    }),
  noAnswer: () => set({ phase: "wrapup", answered: false, seconds: 0 }),
  reset: () => set({ ...EMPTY }),
};

/** Call a lead from any screen. */
export const callLead = (lead, phone) => {
  const slim = slimLead(lead);
  const number = cleanNumber(phone || slim?.phone);
  if (!number) return;
  if (!mounted) {
    placeCall(number);
    return;
  }
  // Finish the current call first; its notes would be lost otherwise
  if (state.phase !== "idle") {
    set({ open: true });
    return;
  }
  set({ ...EMPTY, open: true, number, lead: slim?._id ? slim : null });
  dialer.call();
};

export const useDialer = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state
  );
