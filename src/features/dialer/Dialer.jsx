import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FiChevronDown, FiDelete, FiGrid, FiPhone, FiPhoneOff, FiX } from "react-icons/fi";
import apiClient from "../../api/client";
import { usePermissions } from "../../hooks/usePermissions";
import { useAuth } from "../../hooks/useAuth";
import { getLeads, useGetLeadStatuses, useLogLeadInteraction } from "../leads/api";
import { apiMessage, isClosingStatus, statusIdOf } from "../leads/utils/leadClosing";
import { toLocalInput } from "../leads/utils/leadSections";
import { dialer, registerDialer, useDialer } from "./dialerStore";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "0", "del"];
const PAGES = /^\/(leads|my-calls|lead-dashboard)(\/|$)/;

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const inTwoHours = () => new Date(Date.now() + 2 * 60 * 60 * 1000);
const tomorrowAtTen = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return date;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#3F8CFF]";

const useElapsed = (since) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!since) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
};

/** Leads whose number contains what is typed on the pad. */
const useMatches = (number, enabled) => {
  const digits = number.replace(/\D/g, "").slice(-10);
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(digits), 350);
    return () => clearTimeout(timer);
  }, [digits]);
  const active = enabled && term.length >= 5;
  const { data } = useQuery({
    queryKey: ["leads", "dialer", term],
    queryFn: () => getLeads({ search: term, limit: 5 }),
    enabled: active,
    staleTime: 30 * 1000,
  });
  return active ? data?.data || [] : [];
};

const Pad = ({ state }) => {
  const matches = useMatches(state.number, !state.lead);
  const type = (text) => dialer.setNumber(text.replace(/[^\d+]/g, "").slice(0, 16));
  const press = (key) => {
    if (key === "del") type(state.number.slice(0, -1));
    else if (key !== "+" || !state.number) type(state.number + key);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        dialer.call();
      }}
    >
      <input
        autoFocus
        inputMode="tel"
        aria-label="Phone number"
        value={state.number}
        onChange={(event) => type(event.target.value)}
        placeholder="Enter a number"
        className="w-full bg-transparent py-2 text-center text-2xl font-semibold tracking-wide text-slate-900 outline-none placeholder:text-base placeholder:font-normal placeholder:text-slate-400"
      />
      <div className="min-h-9">
        {state.lead ? (
          <p className="truncate text-center text-xs font-semibold text-[#3F8CFF]">{state.lead.name}</p>
        ) : (
          matches.length > 0 && (
            <ul className="max-h-28 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100">
              {matches.map((lead) => (
                <li key={lead._id}>
                  <button
                    type="button"
                    onClick={() => {
                      dialer.setNumber(String(lead.contact?.phone || lead.phone || "").replace(/[^\d+]/g, ""));
                      dialer.setLead(lead);
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-slate-800">
                      {lead.contact?.name || lead.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-500">{lead.contact?.phone || lead.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-label={key === "del" ? "Delete last digit" : key}
            onClick={() => press(key)}
            className="flex h-12 items-center justify-center rounded-2xl bg-slate-100 text-lg font-semibold text-slate-800 hover:bg-slate-200 active:bg-slate-300"
          >
            {key === "del" ? <FiDelete className="h-5 w-5" /> : key}
          </button>
        ))}
      </div>
      <button
        type="submit"
        disabled={state.number.replace(/\D/g, "").length < 3}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
      >
        <FiPhone className="h-4 w-4" /> Call
      </button>
    </form>
  );
};

const OnCall = ({ state }) => {
  const talking = state.phase === "talking";
  const seconds = useElapsed(talking ? state.answeredAt : state.dialedAt);
  return (
    <div className="text-center">
      <p className="truncate text-base font-bold text-slate-900">{state.lead?.name || state.number}</p>
      {state.lead && <p className="text-xs text-slate-500">{state.number}</p>}
      <p className={`mt-4 text-4xl font-semibold tabular-nums ${talking ? "text-emerald-600" : "text-slate-400"}`}>
        {clock(seconds)}
      </p>
      <p className="mt-1 text-xs text-slate-500">{talking ? "Talking" : "Calling from your phone app"}</p>
      <div className="mt-5 grid gap-2">
        {!talking && (
          <button
            type="button"
            onClick={dialer.answered}
            className="h-11 rounded-2xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            They answered
          </button>
        )}
        <button
          type="button"
          onClick={dialer.end}
          className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-700"
        >
          <FiPhoneOff className="h-4 w-4" /> {talking ? "End call" : "Spoke, call is over"}
        </button>
        {!talking && (
          <button
            type="button"
            onClick={dialer.noAnswer}
            className="h-11 rounded-2xl bg-slate-100 text-sm font-semibold text-slate-600 hover:bg-slate-200"
          >
            No answer
          </button>
        )}
      </div>
      {!talking && (
        <button type="button" onClick={dialer.reset} className="mt-3 text-xs font-semibold text-slate-400 hover:text-slate-600">
          Cancel, I did not call
        </button>
      )}
    </div>
  );
};

const WrapUp = ({ state }) => {
  const queryClient = useQueryClient();
  const { mutateAsync: logInteraction } = useLogLeadInteraction();
  const { data: statusData } = useGetLeadStatuses(state.lead?.project || null);
  const statuses = statusData?.data || [];
  const matches = useMatches(state.number, !state.lead);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [remark, setRemark] = useState(state.answered ? "" : "Called – no answer");
  const [next, setNext] = useState(state.answered ? "" : toLocalInput(inTwoHours()));
  const [stage, setStage] = useState("");
  const [minutes, setMinutes] = useState(String(Math.floor(state.seconds / 60)));
  const [secs, setSecs] = useState(String(state.seconds % 60));
  const [error, setError] = useState("");

  const open = statuses.filter((status) => !isClosingStatus(status));
  const current = statuses.find((status) => statusIdOf(status) === state.lead?.statusId);
  const contacted = open.find((status) => status.category === "Contacted");
  // A first call moves a new lead to Contacted; any other stage stays as it is
  const suggested = !current || current.category === "New" ? contacted || current : current;
  const closed = isClosingStatus(current);
  const stageId = closed ? "" : stage || statusIdOf(suggested);

  const save = async (event) => {
    event.preventDefault();
    const talked = Number(minutes || 0) * 60 + Number(secs || 0);
    if (!state.lead && !name.trim()) return setError("Choose the lead, or enter a name to save this number");
    if (!remark.trim()) return setError("Add a remark about the call");
    if (state.answered && !(talked >= 0 && talked <= state.seconds)) {
      return setError(`The call timer shows ${clock(state.seconds)}. You can shorten it, not extend it.`);
    }
    if (next && new Date(next) <= new Date()) return setError("The next call must be in the future");

    setError("");
    setSaving(true);
    try {
      let lead = state.lead;
      if (!lead) {
        const created = await apiClient.post("/leads", {
          contact: { name: name.trim(), phone: state.number },
          source: "Phone call",
        });
        lead = created.data.data;
        // If logging fails now, a retry must not create the lead again
        dialer.setLead(lead);
      }
      await logInteraction({
        leadId: lead._id,
        interactionData: {
          note: remark.trim(),
          ...(stageId ? { statusId: stageId } : {}),
          scheduled: next ? new Date(next).toISOString() : null,
          isFollowUp: Boolean(next),
          talkSeconds: state.answered ? talked : 0,
          ...(state.answered ? {} : { outcome: "no_answer" }),
          callSource: "dialpad",
        },
      });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast.success(state.answered ? `Call saved (${clock(talked)})` : "Attempt saved");
      dialer.reset();
    } catch (problem) {
      if (problem?.code === "DUPLICATE_LEAD" && problem.duplicate) {
        dialer.setLead(problem.duplicate);
        setError(`${problem.message}. Save again to add the call there.`);
      } else setError(apiMessage(problem, "Could not save the call"));
    } finally {
      setSaving(false);
    }
  };

  const quick = [
    { label: "No follow-up", value: "" },
    { label: "In 2 hours", value: toLocalInput(inTwoHours()) },
    { label: "Tomorrow 10 AM", value: toLocalInput(tomorrowAtTen()) },
  ];

  return (
    <form onSubmit={save} className="space-y-3">
      <div>
        <p className="truncate text-base font-bold text-slate-900">{state.lead?.name || state.number}</p>
        <p className="text-xs text-slate-500">
          {state.answered ? `Call ended · ${clock(state.seconds)}${state.answeredAt ? "" : " including ringing"}` : "No answer"}
        </p>
      </div>

      {!state.lead && (
        <div className="space-y-2 rounded-xl bg-slate-50 p-3">
          {matches.map((lead) => (
            <button
              key={lead._id}
              type="button"
              onClick={() => dialer.setLead(lead)}
              className="block w-full truncate rounded-lg bg-white px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-blue-50"
            >
              {lead.contact?.name || lead.name} · {lead.contact?.phone || lead.phone}
            </button>
          ))}
          <label className="block text-xs font-semibold text-slate-600">
            Save as a new lead
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className={`${inputClass} mt-1 font-normal`} />
          </label>
        </div>
      )}

      {state.answered && (
        <div className="flex items-end gap-2">
          <label className="flex-1 text-xs font-semibold text-slate-600">
            Minutes
            <input type="number" min="0" value={minutes} onChange={(event) => setMinutes(event.target.value)} className={`${inputClass} mt-1 font-normal`} />
          </label>
          <label className="flex-1 text-xs font-semibold text-slate-600">
            Seconds
            <input type="number" min="0" max="59" value={secs} onChange={(event) => setSecs(event.target.value)} className={`${inputClass} mt-1 font-normal`} />
          </label>
        </div>
      )}

      <label className="block text-xs font-semibold text-slate-600">
        Remark
        <textarea
          value={remark}
          onChange={(event) => setRemark(event.target.value)}
          placeholder="What did they say?"
          className={`${inputClass} mt-1 h-20 resize-none font-normal`}
        />
      </label>

      {open.length > 0 && !closed && (
        <label className="block text-xs font-semibold text-slate-600">
          Stage
          <select value={stageId} onChange={(event) => setStage(event.target.value)} className={`${inputClass} mt-1 font-normal`}>
            {open.map((status) => (
              <option key={statusIdOf(status)} value={statusIdOf(status)}>
                {status.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="text-xs font-semibold text-slate-600">
        Next call
        <div className="mt-1 flex flex-wrap gap-1.5">
          {quick.map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={next === item.value}
              onClick={() => setNext(item.value)}
              className={`rounded-full border px-2.5 py-1 text-[11px] ${
                next === item.value ? "border-[#3F8CFF] bg-blue-50 text-[#3F8CFF]" : "border-slate-200 text-slate-500"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="datetime-local"
          aria-label="Next call date and time"
          value={next}
          onChange={(event) => setNext(event.target.value)}
          className={`${inputClass} mt-2 font-normal`}
        />
      </div>

      {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="h-11 w-full rounded-2xl bg-[#3F8CFF] text-sm font-semibold text-white hover:bg-[#2f6bff] disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save call"}
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={() => {
          if (window.confirm("Discard this call? It will not be saved or counted.")) dialer.reset();
        }}
        className="w-full text-xs font-semibold text-slate-400 hover:text-slate-600"
      >
        Discard
      </button>
    </form>
  );
};

// Dial pad for the lead screens: dials through the phone app of the device (tel: link), times the
// call and saves the duration and remark on the lead.
const Dialer = () => {
  const state = useDialer();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const allowed =
    user?.role === "company-admin" ||
    (user?.role !== "client" && (hasPermission("leads", "edit") || hasPermission("tasks", "editLead")));

  useEffect(() => (allowed ? registerDialer() : undefined), [allowed]);

  const busy = state.phase !== "idle";
  if (!allowed || (!busy && !PAGES.test(pathname))) return null;

  if (!state.open) {
    return createPortal(
      <button
        type="button"
        onClick={dialer.open}
        aria-label={busy ? "Return to call" : "Open dial pad"}
        title={busy ? "Return to call" : "Dial pad"}
        className={`fixed bottom-[150px] left-6 z-[60] flex h-12 items-center justify-center gap-2 rounded-full px-3.5 text-white shadow-xl md:bottom-20 md:left-auto md:right-6 ${
          busy ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
        }`}
      >
        {busy ? <FiPhone className="h-5 w-5" /> : <FiGrid className="h-5 w-5" />}
        {busy && <span className="text-xs font-semibold">Call open</span>}
      </button>,
      document.body
    );
  }

  return createPortal(
    <section
      aria-label="Dial pad"
      className="fixed inset-x-0 bottom-0 z-[105] max-h-[90vh] overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-80 sm:rounded-3xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-800">{state.phase === "wrapup" ? "How was the call?" : "Dial pad"}</h2>
        <button
          type="button"
          onClick={dialer.close}
          aria-label={busy ? "Minimise" : "Close dial pad"}
          className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
        >
          {busy ? <FiChevronDown className="h-5 w-5" /> : <FiX className="h-5 w-5" />}
        </button>
      </div>
      {state.phase === "idle" && <Pad state={state} />}
      {(state.phase === "calling" || state.phase === "talking") && <OnCall state={state} />}
      {state.phase === "wrapup" && <WrapUp key={state.dialedAt} state={state} />}
    </section>,
    document.body
  );
};

export default Dialer;
