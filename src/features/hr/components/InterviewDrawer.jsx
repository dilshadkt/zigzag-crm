import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { FiAlertTriangle, FiSearch } from "react-icons/fi";
import { Drawer, Field, btnGhost, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { hrApi } from "../api/hrApi";
import { useCreateInterview, useHrStaff, useUpdateInterview } from "../hooks/useHr";
import { fmtDay, fmtWhen, toLocalInput } from "../utils";

const DURATIONS = [15, 30, 45, 60, 90, 120];

const blank = (rounds) => ({
  roundName: rounds?.[0]?.name || "",
  scheduledAt: "",
  durationMin: 30,
  mode: "in_person",
  location: "",
  meetLink: "",
  interviewers: [],
  note: "",
  notifyCandidate: true,
  createMeet: true,
});

const fromInterview = (i) => ({
  roundName: i.roundName,
  scheduledAt: toLocalInput(i.scheduledAt),
  durationMin: i.durationMin,
  mode: i.mode,
  location: i.location || "",
  meetLink: i.meetLink || "",
  interviewers: (i.interviewers || []).map((u) => String(u._id)),
  note: i.note || "",
  notifyCandidate: false,
  createMeet: true,
});

/** Live clash warnings for the chosen time and people. */
const useClashes = ({ scheduledAt, durationMin, interviewers, excludeId, enabled }) => {
  const [clashes, setClashes] = useState([]);
  const key = `${scheduledAt}|${durationMin}|${interviewers.join(",")}`;
  useEffect(() => {
    if (!enabled || !scheduledAt || !interviewers.length) {
      setClashes([]);
      return undefined;
    }
    const t = setTimeout(() => {
      hrApi
        .clashes({ scheduledAt: new Date(scheduledAt).toISOString(), durationMin, interviewers, excludeId })
        .then((r) => setClashes(r.clashes || []))
        .catch(() => setClashes([]));
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, excludeId]);
  return clashes;
};

const clashText = (c) =>
  c.kind === "leave"
    ? `${c.name} is on ${c.status === "pending" ? "requested " : ""}leave (${fmtDay(c.from)}${c.to && fmtDay(c.to) !== fmtDay(c.from) ? ` – ${fmtDay(c.to)}` : ""})`
    : `${c.name} has another interview at ${fmtWhen(c.at)}${c.candidateName ? ` (${c.candidateName}${c.roundName ? `, ${c.roundName}` : ""})` : ""}`;

export const showResultWarnings = (res) => {
  (res?.warnings || []).forEach((w) => toast(w, { icon: "⚠️" }));
  if (res?.clashes?.length) toast(`Heads up: ${clashText(res.clashes[0])}`, { icon: "⚠️" });
};

const InterviewDrawer = ({ isOpen, onClose, candidate, interview }) => {
  const rounds = candidate?.job?.rounds || [];
  const { data: staffData } = useHrStaff();
  const [form, setForm] = useState(() => blank(rounds));
  const [search, setSearch] = useState("");
  const create = useCreateInterview();
  const update = useUpdateInterview();
  const busy = create.isPending || update.isPending;

  useEffect(() => {
    if (!isOpen) return;
    if (interview) setForm(fromInterview(interview));
    else {
      // Suggest the first round this candidate hasn't had yet
      const done = new Set((candidate?.interviewRounds || []).map(String));
      const next = rounds.find((r) => !done.has(r.name)) || rounds[0];
      setForm({ ...blank(rounds), roundName: next?.name || "" });
    }
    setSearch("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, interview?._id]);

  const clashes = useClashes({
    scheduledAt: form.scheduledAt,
    durationMin: Number(form.durationMin),
    interviewers: form.interviewers,
    excludeId: interview?._id,
    enabled: isOpen,
  });

  const staff = useMemo(() => {
    const list = staffData?.staff || [];
    const q = search.trim().toLowerCase();
    const filtered = q ? list.filter((s) => `${s.name} ${s.position}`.toLowerCase().includes(q)) : list;
    // Chosen people first
    return [...filtered].sort((a, b) => Number(form.interviewers.includes(String(b._id))) - Number(form.interviewers.includes(String(a._id))));
  }, [staffData, search, form.interviewers]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const toggle = (id) =>
    setForm((f) => ({ ...f, interviewers: f.interviewers.includes(id) ? f.interviewers.filter((x) => x !== id) : [...f.interviewers, id] }));

  const submit = (e) => {
    e.preventDefault();
    const body = {
      ...form,
      scheduledAt: new Date(form.scheduledAt).toISOString(),
      durationMin: Number(form.durationMin),
      roundNo: Math.max(1, rounds.findIndex((r) => r.name === form.roundName) + 1),
    };
    const done = (res) => {
      showResultWarnings(res);
      onClose();
    };
    if (interview) update.mutate({ id: interview._id, ...body }, { onSuccess: done });
    else create.mutate({ candidateId: candidate._id, ...body }, { onSuccess: done });
  };

  const valid = form.roundName && form.scheduledAt && form.interviewers.length;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={interview ? "Change interview" : `Book an interview with ${candidate?.name || ""}`}
      subtitle={candidate?.job?.title}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="hr-interview-form" className={btnPrimary} disabled={busy || !valid}>
            {busy ? "Saving…" : interview ? "Save changes" : "Book interview"}
          </button>
        </>
      }
    >
      <form id="hr-interview-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Round" required>
            <select className={selectCls} value={form.roundName} onChange={set("roundName")}>
              {!rounds.some((r) => r.name === form.roundName) && form.roundName && <option value={form.roundName}>{form.roundName}</option>}
              {rounds.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Length">
            <select className={selectCls} value={form.durationMin} onChange={set("durationMin")}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d < 60 ? `${d} min` : `${d / 60} hour${d > 60 ? "s" : ""}`}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date and time" required className="col-span-2">
            <input type="datetime-local" className={inputCls} value={form.scheduledAt} onChange={set("scheduledAt")} data-testid="hr-interview-when" />
          </Field>
          <Field label="How">
            <select className={selectCls} value={form.mode} onChange={set("mode")}>
              <option value="in_person">In person</option>
              <option value="online">Online (video)</option>
              <option value="phone">Phone call</option>
            </select>
          </Field>
          {form.mode === "in_person" && (
            <Field label="Place">
              <input className={inputCls} value={form.location} onChange={set("location")} placeholder="e.g. Office, 2nd floor" />
            </Field>
          )}
          {form.mode === "online" && (
            <Field label="Meeting link" hint="Leave empty to create a Google Meet link">
              <input className={inputCls} value={form.meetLink} onChange={set("meetLink")} placeholder="https://" />
            </Field>
          )}
        </div>

        <Field label={`Interviewers (${form.interviewers.length} chosen)`} required>
          <div className="border border-slate-200 rounded-xl">
            <div className="relative border-b border-slate-100">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input className="w-full pl-9 pr-3 py-2 text-sm outline-none rounded-t-xl" placeholder="Search staff" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-50">
              {staff.map((s) => {
                const id = String(s._id);
                return (
                  <label key={id} className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-slate-50">
                    <input type="checkbox" checked={form.interviewers.includes(id)} onChange={() => toggle(id)} />
                    <span className="text-sm text-slate-700">{s.name}</span>
                    {s.position && <span className="text-[11px] text-slate-400">{s.position}</span>}
                  </label>
                );
              })}
              {!staff.length && <p className="px-3 py-3 text-xs text-slate-400">Nobody matches.</p>}
            </div>
          </div>
        </Field>

        {clashes.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800" data-testid="hr-clash-warning">
            <p className="font-semibold flex items-center gap-1.5">
              <FiAlertTriangle /> Check before booking
            </p>
            <ul className="mt-1 space-y-0.5 list-disc list-inside">
              {clashes.map((c, i) => (
                <li key={i}>{clashText(c)}</li>
              ))}
            </ul>
          </div>
        )}

        <Field label="Note for the interviewers">
          <textarea className={inputCls} rows={2} value={form.note} onChange={set("note")} placeholder="What to focus on, test to give…" />
        </Field>

        <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" className="mt-0.5" checked={form.notifyCandidate} onChange={set("notifyCandidate")} disabled={!candidate?.email} />
          <span>
            {interview ? "Email the candidate about the change" : "Email the interview details to the candidate"}
            {!candidate?.email && <span className="block text-[11px] text-slate-400">No email on file. Send it by WhatsApp from the interview.</span>}
          </span>
        </label>
        <p className="text-[11px] text-slate-400">Interviewers get a notification with a link to mark the candidate.</p>
      </form>
    </Drawer>
  );
};

export default InterviewDrawer;
