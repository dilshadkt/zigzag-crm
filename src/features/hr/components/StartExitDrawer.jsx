import React, { useEffect, useMemo, useState } from "react";
import { Drawer, Field, btnGhost, btnPrimary, inputCls, selectCls } from "../../accounts/components/ui";
import { useHrStaff, useStartExit } from "../hooks/useHr";
import { EXIT_TYPE_LABELS, fmtDay, todayKey } from "../utils";

const defaultNotice = (employmentType, type) => {
  if (type === "termination" || type === "absconding") return 0;
  return employmentType === "intern" ? 7 : 30;
};

const addDays = (key, days) => {
  if (!key) return "";
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (Number(days) || 0));
  return d.toISOString().slice(0, 10);
};

/**
 * Records a resignation / termination / end of internship. The person keeps
 * working until the last working day; HR then finishes the exit.
 */
const StartExitDrawer = ({ isOpen, onClose, employee, defaultType = "resignation", onStarted }) => {
  const { data: staffData } = useHrStaff();
  const start = useStartExit();
  const [form, setForm] = useState(null);
  const [lwdTouched, setLwdTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const type = defaultType;
    const days = defaultNotice(employee?.employmentType, type);
    const today = todayKey();
    setForm({ employee: employee?._id || "", type, reason: "", noticeDate: today, noticePeriodDays: days, lastWorkingDay: addDays(today, days), immediate: false });
    setLwdTouched(false);
  }, [isOpen, employee, defaultType]);

  const staff = staffData?.staff || [];
  const chosen = useMemo(() => employee || staff.find((s) => String(s._id) === String(form?.employee)), [employee, staff, form?.employee]);

  if (!form) return null;
  const update = (patch) =>
    setForm((f) => {
      const next = { ...f, ...patch };
      if (patch.type !== undefined && patch.noticePeriodDays === undefined) next.noticePeriodDays = defaultNotice(chosen?.employmentType, patch.type);
      if (next.immediate) {
        next.noticePeriodDays = 0;
        next.lastWorkingDay = todayKey();
      } else if (!lwdTouched || patch.noticePeriodDays !== undefined || patch.noticeDate !== undefined || patch.type !== undefined) {
        next.lastWorkingDay = addDays(next.noticeDate, next.noticePeriodDays);
      }
      return next;
    });

  const reasonNeeded = form.type === "termination" || form.type === "absconding";
  const valid = form.employee && form.type && form.lastWorkingDay && (!reasonNeeded || form.reason.trim());

  const submit = (e) => {
    e.preventDefault();
    start.mutate(
      {
        employee: form.employee,
        type: form.type,
        reason: form.reason,
        noticeDate: form.noticeDate,
        noticePeriodDays: Number(form.noticePeriodDays),
        lastWorkingDay: form.lastWorkingDay,
        immediate: form.immediate,
      },
      {
        onSuccess: (res) => {
          onClose();
          onStarted?.(res.exit);
        },
      }
    );
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={employee ? `Exit: ${employee.name}` : "Start an exit"}
      subtitle="They keep working until the last working day. Then tick the checklist, hand over their work and finish the exit."
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="hr-start-exit" className={btnPrimary} disabled={!valid || start.isPending} data-testid="hr-start-exit-submit">
            {start.isPending ? "Saving…" : "Start exit"}
          </button>
        </>
      }
    >
      <form id="hr-start-exit" onSubmit={submit} className="space-y-4">
        {!employee && (
          <Field label="Employee" required>
            <select className={selectCls} value={form.employee} onChange={(e) => update({ employee: e.target.value })}>
              <option value="">Choose</option>
              {staff.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                  {s.position ? ` · ${s.position}` : ""}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Type" required>
          <select className={selectCls} value={form.type} onChange={(e) => update({ type: e.target.value, immediate: false })}>
            {Object.entries(EXIT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Reason" required={reasonNeeded}>
          <textarea className={inputCls} rows={3} value={form.reason} onChange={(e) => update({ reason: e.target.value })} placeholder={reasonNeeded ? "Why the employment is ending" : "e.g. Higher studies, moving city"} />
        </Field>
        {(form.type === "termination" || form.type === "absconding") && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.immediate} onChange={(e) => update({ immediate: e.target.checked })} />
            With immediate effect (last working day today)
          </label>
        )}
        {!form.immediate && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={form.type === "resignation" ? "Resignation given on" : "Notice given on"}>
              <input type="date" className={inputCls} value={form.noticeDate} onChange={(e) => update({ noticeDate: e.target.value })} />
            </Field>
            <Field label="Notice period (days)">
              <input type="number" min={0} max={365} className={inputCls} value={form.noticePeriodDays} onChange={(e) => update({ noticePeriodDays: e.target.value })} />
            </Field>
            <Field label="Last working day" required hint={form.lastWorkingDay ? fmtDay(form.lastWorkingDay) : ""} className="col-span-2">
              <input
                type="date"
                className={inputCls}
                value={form.lastWorkingDay}
                min={form.noticeDate}
                onChange={(e) => {
                  setLwdTouched(true);
                  setForm((f) => ({ ...f, lastWorkingDay: e.target.value }));
                }}
                data-testid="hr-exit-lwd"
              />
            </Field>
          </div>
        )}
      </form>
    </Drawer>
  );
};

export default StartExitDrawer;
