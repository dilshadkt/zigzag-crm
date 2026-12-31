import React, { useState } from "react";
import { Card, Drawer, Field, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { dayKey, fmtDay, fmtDateTime, toLocalInput } from "../utils";
import { DECISION_LABELS, RATINGS, RECOMMENDATION_LABELS, REVIEW_TYPE_LABELS } from "./shared";

/** Write (or correct) a review, then HR's decision on it. */
const ReviewDrawer = ({ review, data, write, onClose }) => {
  const { access } = data;
  const lead = access.manage || access.manager;
  const locked = review.approved || !lead;
  const [form, setForm] = useState(() => ({
    outcome: review.outcome || "",
    feedback: review.feedback || "",
    privateNotes: review.privateNotes || "",
    recommendation: review.recommendation || "",
    ratings: Object.fromEntries((review.ratings || []).map((r) => [r.key, { score: r.score, evidence: r.evidence || "" }])),
  }));
  const [approval, setApproval] = useState({ decision: "", effectiveDate: dayKey(new Date()), reason: "" });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const rate = (key, patch) => set("ratings", { ...form.ratings, [key]: { evidence: "", ...form.ratings[key], ...patch } });
  const path = `/reviews/${review._id}`;
  const body = () => ({ ...form, ratings: Object.entries(form.ratings).map(([key, r]) => ({ key, ...r })) });

  const textArea = (key, label, hint) => (
    <Field label={label} hint={hint}>
      <textarea className={inputCls} rows={3} value={form[key]} disabled={locked} onChange={(e) => set(key, e.target.value)} />
    </Field>
  );

  return (
    <Drawer
      isOpen
      onClose={onClose}
      width="max-w-2xl"
      title={REVIEW_TYPE_LABELS[review.type]}
      subtitle={`${data.employee.name} · ${fmtDateTime(review.date)}`}
      footer={
        !locked && (
          <>
            <button className={btnGhost} disabled={write.isPending} onClick={() => write.mutate({ path, body: body() }, { onSuccess: onClose })}>
              Save
            </button>
            {review.status === "planned" && (
              <button
                className={btnPrimary}
                disabled={write.isPending || !form.outcome.trim()}
                onClick={() => write.mutate({ path, body: { ...body(), complete: true } }, { onSuccess: onClose })}
              >
                Mark review done
              </button>
            )}
          </>
        )
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          {RATINGS.map(([key, label]) => (
            <div key={key} className="grid grid-cols-[110px_80px_1fr] gap-2 items-center">
              <span className="text-xs font-semibold text-slate-600">{label}</span>
              <select
                className={selectCls}
                value={form.ratings[key]?.score || ""}
                disabled={locked}
                aria-label={`${label} rating`}
                onChange={(e) => rate(key, { score: Number(e.target.value) || undefined })}
              >
                <option value="">—</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <input
                className={inputCls}
                placeholder="Evidence"
                value={form.ratings[key]?.evidence || ""}
                disabled={locked}
                onChange={(e) => rate(key, { evidence: e.target.value })}
              />
            </div>
          ))}
        </div>
        {(lead || access.hr) && textArea("outcome", "Outcome / meeting notes", "Not shown to the employee")}
        {textArea("feedback", "Feedback for the employee", "Shown to them after HR approves")}
        {access.manage && textArea("privateNotes", "Private HR notes")}
        {(lead || access.hr) && (
          <Field label="Recommendation">
            <select className={selectCls} value={form.recommendation} disabled={locked} onChange={(e) => set("recommendation", e.target.value)}>
              <option value="">None</option>
              {Object.entries(RECOMMENDATION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        )}
        {access.manage && review.status === "completed" && !review.approved && (
          <div className="rounded-xl border border-slate-100 p-3 space-y-2">
            <p className="text-sm font-bold text-slate-800">HR decision</p>
            <p className="text-xs text-slate-500">
              Save any changes first. Approving records the decision and shows the feedback to the employee. To change probation, use Extend or End
              probation on their lifecycle page; to end employment, start an exit.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <select className={selectCls} value={approval.decision} onChange={(e) => setApproval({ ...approval, decision: e.target.value })} aria-label="Decision">
                <option value="">Choose decision</option>
                {Object.entries(DECISION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input type="date" className={inputCls} value={approval.effectiveDate} onChange={(e) => setApproval({ ...approval, effectiveDate: e.target.value })} aria-label="Effective date" />
            </div>
            <input className={inputCls} placeholder="Reason (needed to extend or end)" value={approval.reason} onChange={(e) => setApproval({ ...approval, reason: e.target.value })} />
            <button
              className={btnPrimary}
              disabled={!approval.decision || write.isPending}
              onClick={() => write.mutate({ path: `${path}/approve`, method: "post", body: approval }, { onSuccess: onClose })}
            >
              Approve
            </button>
          </div>
        )}
      </div>
    </Drawer>
  );
};

const Actions = ({ review, data, write, staff }) => {
  const lead = data.access.manage || data.access.manager;
  const [action, setAction] = useState({ title: "", owner: "", dueDate: "" });
  return (
    <div className="mt-2 space-y-1">
      {(review.actions || []).map((a) => (
        <label key={a._id} className="flex items-start gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={a.done}
            disabled={!(lead || (data.access.self && a.owner === data.employee._id))}
            onChange={(e) => write.mutate({ path: `/reviews/${review._id}/actions/${a._id}`, body: { done: e.target.checked } })}
          />
          <span className={a.done ? "line-through text-slate-400" : ""}>
            {a.title}
            {data.people[a.owner] ? ` · ${data.people[a.owner]}` : ""}
            {a.dueDate ? ` · due ${fmtDay(a.dueDate)}` : ""}
          </span>
        </label>
      ))}
      {lead && !review.approved && review.status !== "cancelled" && (
        <div className="grid grid-cols-[1fr_auto_auto] md:grid-cols-[1fr_150px_140px_auto] gap-1.5 pt-1">
          <input className={inputCls} placeholder="Action item" value={action.title} onChange={(e) => setAction({ ...action, title: e.target.value })} />
          <select className={selectCls} value={action.owner} onChange={(e) => setAction({ ...action, owner: e.target.value })} aria-label="Action owner">
            <option value="">{data.employee.name}</option>
            {staff
              .filter((s) => s._id !== data.employee._id)
              .map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
          </select>
          <input type="date" className={inputCls} value={action.dueDate} onChange={(e) => setAction({ ...action, dueDate: e.target.value })} aria-label="Action due date" />
          <button
            className={btnSmall}
            disabled={!action.title.trim()}
            onClick={() =>
              write.mutate({ path: `/reviews/${review._id}`, body: { newAction: action } }, { onSuccess: () => setAction({ title: "", owner: "", dueDate: "" }) })
            }
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
};

const CHECK_IN_DAYS = { first_week: 7, day30: 30, day60: 60, day90: 90 };

/** 10 AM on the usual day for this review, when that is still ahead. */
const usualDate = (type, employee) => {
  const from = type === "probation" ? employee.probationEndDate : employee.joiningDate;
  if (!from || (type !== "probation" && !CHECK_IN_DAYS[type])) return "";
  const date = new Date(from);
  date.setDate(date.getDate() + (CHECK_IN_DAYS[type] || 0));
  date.setHours(10, 0, 0, 0);
  return date > new Date() ? toLocalInput(date) : "";
};

const Reviews = ({ data, write, staff }) => {
  const { access, reviews, nextReview } = data;
  const lead = access.manage || access.manager;
  const [booking, setBooking] = useState({ type: data.employee.isOnProbation ? "probation" : "day30", date: "" });
  const [openId, setOpenId] = useState(null);
  const [comment, setComment] = useState("");
  const open = reviews.find((r) => r._id === openId);

  return (
    <Card title="Reviews" subtitle={nextReview ? `Next: ${REVIEW_TYPE_LABELS[nextReview.type]}, ${fmtDay(nextReview.date)}${nextReview.scheduled ? "" : " (not booked)"}${nextReview.overdue ? ", overdue" : ""}` : undefined}>
      {lead && !data.employee.isArchived && (
        <div className="flex flex-wrap gap-2 mb-3">
          <select className={`${selectCls} !w-auto`} value={booking.type} onChange={(e) => setBooking({ type: e.target.value, date: usualDate(e.target.value, data.employee) || booking.date })} aria-label="Review type">
            {Object.entries(REVIEW_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input type="datetime-local" className={`${inputCls} !w-auto`} value={booking.date} onChange={(e) => setBooking({ ...booking, date: e.target.value })} aria-label="Review date and time" />
          <button
            className={btnPrimary}
            disabled={!booking.date || write.isPending}
            onClick={() =>
              write.mutate(
                { path: "/reviews", method: "post", body: { type: booking.type, date: new Date(booking.date).toISOString() } },
                { onSuccess: () => setBooking({ ...booking, date: "" }) },
              )
            }
          >
            Book meeting
          </button>
        </div>
      )}
      {!reviews.length && <p className="text-xs text-slate-400">No reviews yet.</p>}
      <ul className="space-y-2">
        {reviews.map((r) => (
          <li key={r._id} className="rounded-xl border border-slate-100 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-700">{REVIEW_TYPE_LABELS[r.type]}</p>
                <p className="text-[11px] text-slate-400">
                  {fmtDateTime(r.date)} · {r.status === "planned" ? "Booked" : r.status === "cancelled" ? "Cancelled" : r.approved ? "Approved" : "Waiting for HR approval"}
                  {r.participants.length ? ` · ${r.participants.map((p) => p.name).join(", ")}` : ""}
                </p>
              </div>
              <div className="flex gap-1.5">
                {lead && r.status === "planned" && (
                  <>
                    <input
                      type="datetime-local"
                      className={`${inputCls} !w-auto !h-8 !py-0 !text-xs`}
                      defaultValue={toLocalInput(r.date)}
                      aria-label="Move the review"
                      onBlur={(e) =>
                        e.target.value && e.target.value !== toLocalInput(r.date) && write.mutate({ path: `/reviews/${r._id}`, body: { date: new Date(e.target.value).toISOString() } })
                      }
                    />
                    <button className={btnSmall} onClick={() => write.mutate({ path: `/reviews/${r._id}`, body: { cancel: true } })}>
                      Cancel
                    </button>
                  </>
                )}
                {r.status !== "cancelled" && (lead || access.hr || r.approved) && (
                  <button className={btnSmall} onClick={() => setOpenId(r._id)}>
                    {lead && !r.approved ? "Write / decide" : "Open"}
                  </button>
                )}
              </div>
            </div>
            {r.approval && (
              <p className="text-xs text-slate-600 mt-1">
                Decision: <b>{DECISION_LABELS[r.approval.decision]}</b> from {fmtDay(r.approval.effectiveDate)}
                {r.approval.reason ? ` · ${r.approval.reason}` : ""}
                {r.acknowledgedAt ? ` · received by employee ${fmtDay(r.acknowledgedAt)}` : " · not yet received by employee"}
                {r.employeeComment ? ` · "${r.employeeComment}"` : ""}
              </p>
            )}
            {access.self && r.approved && !r.acknowledgedAt && (
              <div className="flex gap-2 mt-2">
                <input className={inputCls} placeholder="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button className={btnPrimary} onClick={() => write.mutate({ path: `/reviews/${r._id}/acknowledge`, method: "post", body: { comment } })}>
                  I received this
                </button>
              </div>
            )}
            <Actions review={r} data={data} write={write} staff={staff} />
          </li>
        ))}
      </ul>
      {open && <ReviewDrawer key={open._id} review={open} data={data} write={write} onClose={() => setOpenId(null)} />}
    </Card>
  );
};

export default Reviews;
