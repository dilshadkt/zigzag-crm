import React, { useState } from "react";
import { FiCheck, FiEye, FiPlus, FiX } from "react-icons/fi";
import { Field, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useApplyReschedule, usePreviewReschedule, useReopenDay } from "../hooks/useAcademy";
import { fmtDay, todayKey } from "../utils";

const btnGhost = "px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5";

/**
 * New dates for classes lost to a holiday, faculty leave or a cancellation.
 * Nothing moves until approved; classes already started are never touched.
 */
const ReschedulePanel = ({ batch, closedDays, extraFor, onExtraDone }) => {
  const preview = usePreviewReschedule();
  const apply = useApplyReschedule();
  const reopen = useReopenDay();
  const [day, setDay] = useState(todayKey());
  const [cancelDays, setCancelDays] = useState([]);
  const [reason, setReason] = useState("");
  const [plan, setPlan] = useState(null);

  const busy = preview.isPending || apply.isPending;
  const change = (days) => {
    setCancelDays(days);
    setPlan(null);
  };
  const load = (substitutes = {}) => {
    const body = { cancelDays, reason: reason.trim() || undefined, substitutes, extraFor: extraFor?._id };
    preview.mutate({ batchId: batch._id, ...body }, { onSuccess: (data) => setPlan({ ...data, body }) });
  };

  const approve = () =>
    apply.mutate(
      { batchId: batch._id, ...plan.body, expected: plan.moves.map((m) => ({ taskId: m.taskId, to: m.to })), extraDay: plan.extra?.day },
      {
        onSuccess: () => {
          setPlan(null);
          setCancelDays([]);
          setReason("");
          onExtraDone();
        },
        onError: () => setPlan(null),
      }
    );

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Holidays and approved faculty leave are found automatically. Add any other day the class is not being held, such as an event or guest lecture.
      </p>
      {extraFor && (
        <p className="flex items-center justify-between gap-3 text-sm bg-blue-50 text-blue-800 rounded-lg px-3 py-2">
          <span>Another class for: {extraFor.title}</span>
          <button className="text-xs font-semibold" onClick={onExtraDone}>
            Cancel
          </button>
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Cancelled date">
          <div className="flex gap-2">
            <input type="date" className={inputCls} value={day} onChange={(e) => setDay(e.target.value)} />
            <button type="button" className={btnGhost} onClick={() => day && !cancelDays.includes(day) && change([...cancelDays, day].sort())}>
              <FiPlus /> Add
            </button>
          </div>
        </Field>
        <Field label="Reason" required={cancelDays.length > 0}>
          <input
            className={inputCls}
            value={reason}
            maxLength={200}
            onChange={(e) => {
              setReason(e.target.value);
              setPlan(null);
            }}
            placeholder="e.g. Guest lecture"
          />
        </Field>
      </div>
      {cancelDays.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {cancelDays.map((d) => (
            <button key={d} className="inline-flex items-center gap-1 text-xs rounded-full bg-slate-100 px-2.5 py-1 text-slate-600" onClick={() => change(cancelDays.filter((x) => x !== d))}>
              {fmtDay(d)} <FiX />
            </button>
          ))}
        </div>
      )}
      {closedDays.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500">Already cancelled:</span>
          {closedDays.map((c) => (
            <button
              key={c.day}
              className="inline-flex items-center gap-1 text-xs rounded-full bg-slate-100 px-2.5 py-1 text-slate-600"
              onClick={() => reopen.mutate({ batchId: batch._id, day: c.day }, { onSuccess: () => setPlan(null) })}
              disabled={busy || reopen.isPending}
              aria-label={`Reopen ${fmtDay(c.day)}`}
            >
              {fmtDay(c.day)} ({c.reason}) <FiX />
            </button>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button className={btnGhost} onClick={() => load()} disabled={busy || (cancelDays.length > 0 && !reason.trim())}>
          <FiEye /> {preview.isPending ? "Checking…" : "Check what moves"}
        </button>
      </div>

      {plan && (
        <div className="space-y-3" data-testid="reschedule-plan">
          {plan.unplaced.map((u) => (
            <p key={u.taskId} className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
              No free date found for {u.title}
            </p>
          ))}
          {plan.extra && (
            <p className="text-sm text-slate-700">
              Extra class on <b>{fmtDay(plan.extra.day)}</b> · {plan.extra.moduleTitle}
              {plan.extra.topics.length ? `: ${plan.extra.topics.join(", ")}` : ""}
            </p>
          )}
          {plan.absences.map((a) => (
            <div key={a.taskId} className="rounded-xl border border-slate-100 px-3.5 py-2.5">
              <p className="text-sm font-semibold text-slate-700">
                {fmtDay(a.day)} · {a.reason}
              </p>
              <p className="text-xs text-slate-400 mb-1.5">
                {a.title}
                {a.alsoFor?.length ? ` · also changes for ${a.alsoFor.join(", ")}` : ""}
              </p>
              <select
                className={selectCls}
                value={a.substitute || ""}
                disabled={busy}
                aria-label={`Substitute on ${fmtDay(a.day)}`}
                onChange={(e) => load({ ...plan.body.substitutes, [a.taskId]: e.target.value })}
              >
                <option value="">{a.options.length ? "Move to the next free day" : "Nobody is free, so it moves"}</option>
                {a.options.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.name} takes it{o.backup ? " · backup" : ""}
                    {o.clashes.length ? ` · also has ${o.clashes.join(", ")}` : ""}
                    {o.otherWork.tasks ? ` · ${o.otherWork.tasks} other task(s) that day` : ""}
                  </option>
                ))}
              </select>
            </div>
          ))}
          {!plan.moves.length ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">No upcoming class needs to move.</p>
              {(plan.body.cancelDays.length > 0 || plan.extra || plan.absences.some((a) => a.substitute)) && (
                <button className={btnPrimary} disabled={busy} onClick={approve}>
                  <FiCheck /> {plan.extra || plan.absences.length ? "Approve changes" : "Save cancelled dates"}
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                <b>{plan.moves.length}</b> class(es) move · last class {fmtDay(plan.lastDay)}
                {plan.batchEndDay ? ` · batch ends ${fmtDay(plan.batchEndDay)}` : ""}
              </p>
              {plan.batchEndDay && plan.lastDay > plan.batchEndDay && (
                <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">The last class would fall after the batch end date.</p>
              )}
              <ul className="max-h-80 overflow-y-auto divide-y divide-slate-50 rounded-xl border border-slate-100">
                {plan.moves.map((m) => (
                  <li key={m.taskId} className="px-3.5 py-2">
                    <p className="text-sm font-semibold text-slate-700">
                      {fmtDay(m.from)} → {fmtDay(m.to)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {m.title} · {m.faculty} · {m.reason}
                      {m.alsoFor?.length ? ` · also moves for ${m.alsoFor.join(", ")}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="flex justify-end">
                <button
                  className={btnPrimary}
                  disabled={busy}
                  onClick={approve}
                >
                  <FiCheck /> {apply.isPending ? "Moving…" : plan.extra || plan.absences.length ? "Approve changes" : "Approve new dates"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default ReschedulePanel;
