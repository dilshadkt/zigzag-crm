import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiTarget } from "react-icons/fi";
import Modal from "../../components/shared/modal";
import { btnGhost, btnPrimary } from "../accounts/components/ui";
import { useAuth } from "../../hooks/useAuth";
import { useKpiWaiting } from "./api";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const waitingParts = (d) =>
  [d?.review?.length > 0 && `${plural(d.review.length, "review")} to do`, d?.calibrate?.length > 0 && `${d.calibrate.length} to calibrate`, d?.approve?.length > 0 && `${d.approve.length} to approve`, d?.adjustments > 0 && `${plural(d.adjustments, "adjustment")} to decide`, d?.appeals > 0 && `${plural(d.appeals, "appeal")} to answer`].filter(Boolean);

/**
 * On the dashboards of people who review KPI: a shortcut with what is waiting, and
 * one popup a month when the reviews open. The shortcut stays until they are done.
 */
const ReviewReminder = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data } = useKpiWaiting(Boolean(user) && !["client", "student"].includes(user.role));
  const key = data?.month ? `kpi-review-seen-${user._id || user.id}-${data.month}` : null;
  const [closed, setClosed] = useState(false);
  if (!data?.enabled || !data.access?.reviews) return null;
  const parts = waitingParts(data);
  let seen = closed;
  try {
    seen = seen || Boolean(localStorage.getItem(key));
  } catch {
    /* private window: the popup shows once per visit */
  }
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  };
  const start = () => {
    close();
    navigate(`/my-kpi?tab=team&month=${data.month}`);
  };
  return (
    <>
      <div className="bg-white border border-slate-100 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <FiTarget className="w-5 h-5 text-[#3F8CFF] shrink-0" />
          <div><p className="text-sm font-bold text-slate-800">KPI Review</p><p className="text-xs text-slate-500">{parts.length ? `${data.monthLabel}: ${parts.join(", ")}` : `${data.monthLabel}: nothing waiting for you`}</p></div>
        </div>
        <div className="flex gap-2">
          {data.access.adjust && <button className={btnGhost} onClick={() => navigate("/my-kpi?tab=adjustments")}>Manual adjustment</button>}
          <button className={parts.length ? btnPrimary : btnGhost} onClick={() => navigate(`/my-kpi?tab=team&month=${data.month}`)}>Open reviews</button>
        </div>
      </div>
      <Modal isOpen={data.review.length > 0 && !seen} onClose={close} title={`KPI review for ${data.monthLabel}`}>
        <div className="pt-4">
          <p className="text-sm text-slate-600">{plural(data.review.length, "employee is", "employees are")} waiting for your review. The CRM's figures are filled in; you enter only what it can't see.</p>
          <ul className="mt-3 max-h-56 overflow-y-auto divide-y divide-slate-100">{data.review.map((p) => <li key={p._id} className="py-2 text-sm text-slate-800">{p.name}<span className="text-xs text-slate-500"> {p.position}</span></li>)}</ul>
          <div className="flex justify-end gap-2 mt-4"><button className={btnGhost} onClick={close}>Later</button><button className={btnPrimary} onClick={start}>Start reviewing</button></div>
        </div>
      </Modal>
    </>
  );
};

export default ReviewReminder;
