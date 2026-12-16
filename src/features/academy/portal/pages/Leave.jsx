import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { studentApi } from "../studentClient";
import { PageTitle, Panel, Pill } from "../ui";
import { LEAVE_STATUS, fmtDay, leaveDays, todayKey } from "../../utils";

const inputCls = "w-full h-11 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#3F8CFF] bg-white";

const STATUS = { ...LEAVE_STATUS, pending: { ...LEAVE_STATUS.pending, label: "Waiting for approval" } };

const Leave = () => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["student-portal", "leaves"], queryFn: studentApi.leaves });
  const [form, setForm] = useState({ fromDay: todayKey(), toDay: todayKey(), reason: "" });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["student-portal"] });

  const request = useMutation({
    mutationFn: studentApi.requestLeave,
    onSuccess: () => {
      toast.success("Leave request sent");
      setForm({ fromDay: todayKey(), toDay: todayKey(), reason: "" });
      refresh();
    },
    onError: (err) => toast.error(err?.message || "Could not send the request"),
  });
  const cancel = useMutation({
    mutationFn: studentApi.cancelLeave,
    onSuccess: () => {
      toast.success("Request cancelled");
      refresh();
    },
    onError: (err) => toast.error(err?.message || "Could not cancel"),
  });

  const leaves = data?.leaves || [];
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  return (
    <div>
      <PageTitle title="Leave" subtitle="Ask for leave before you miss a class. Approved days show as Excused in your attendance and don't lower your percentage." />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3 items-start">
        <Panel title="Ask for leave">
          <form
            className="space-y-3"
            onSubmit={(ev) => {
              ev.preventDefault();
              request.mutate(form);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-600 mb-1">From</span>
                <input
                  type="date"
                  className={inputCls}
                  value={form.fromDay}
                  onChange={(e) => set({ fromDay: e.target.value, toDay: form.toDay < e.target.value ? e.target.value : form.toDay })}
                  required
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-600 mb-1">To</span>
                <input type="date" className={inputCls} value={form.toDay} min={form.fromDay} onChange={(e) => set({ toDay: e.target.value })} required />
              </label>
            </div>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-600 mb-1">Reason</span>
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#3F8CFF]"
                rows={3}
                maxLength={500}
                value={form.reason}
                onChange={(e) => set({ reason: e.target.value })}
                placeholder="e.g. Fever, family function"
                required
              />
            </label>
            <button type="submit" disabled={!form.reason.trim() || request.isPending} className="w-full h-11 rounded-xl bg-[#3F8CFF] text-white font-semibold disabled:opacity-50">
              {request.isPending ? "Sending…" : "Send request"}
            </button>
            <p className="text-xs text-[#91929E]">Your trainer or the academy office approves it. You can ask for up to 7 days back.</p>
          </form>
        </Panel>

        <Panel title="Your requests">
          {isLoading ? (
            <p className="text-sm text-[#91929E]">Loading…</p>
          ) : !leaves.length ? (
            <p className="text-sm text-[#91929E]">No leave requests yet.</p>
          ) : (
            <ul className="space-y-2">
              {leaves.map((l) => (
                <li key={l._id} className="rounded-2xl border border-[#EEF3F9] px-4 py-3" data-testid="portal-leave">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0A1629]">
                        {l.fromDay === l.toDay ? fmtDay(l.fromDay) : `${fmtDay(l.fromDay)} – ${fmtDay(l.toDay)}`}
                        <span className="font-normal text-xs text-[#91929E]">
                          {" "}
                          · {leaveDays(l)} day{leaveDays(l) === 1 ? "" : "s"}
                        </span>
                      </p>
                      <p className="text-xs text-[#7D8592] mt-0.5 whitespace-pre-line">{l.reason}</p>
                      {l.decisionNote && <p className="text-xs text-[#0A1629] mt-1">Note from the academy: {l.decisionNote}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Pill status={l.status} map={STATUS} />
                      {l.status === "pending" && (
                        <button
                          className="text-xs font-bold text-red-600 hover:underline disabled:opacity-50"
                          onClick={() => cancel.mutate(l._id)}
                          disabled={cancel.isPending}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
};

export default Leave;
