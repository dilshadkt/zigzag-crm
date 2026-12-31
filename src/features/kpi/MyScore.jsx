import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ConfirmModal, EmptyState, ErrorState, Spinner, StatusBadge, btnGhost, btnPrimary } from "../accounts/components/ui";
import { useAuth } from "../../hooks/useAuth";
import { useMyAction, useMyKpi } from "./api";
import { Combined, MonthPicker, Note } from "./components";
import Scorecard from "./Scorecard";
import AdjustmentForm from "./adjustments/AdjustmentForm";
import AdjustmentList from "./adjustments/AdjustmentList";
import { Appeals, Points } from "./reviews/ReviewDrawer";
import { REVIEW_STATUS, dateText, monthText, thisMonth } from "./utils";

const MyScore = () => {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const asked = params.get("month");
  const [month, setMonth] = useState(/^\d{4}-\d{2}$/.test(asked || "") && asked <= thisMonth() ? asked : thisMonth());
  const [ask, setAsk] = useState(null);
  const [exception, setException] = useState(null);
  const { data, isLoading, isError, error, refetch } = useMyKpi(month);
  const action = useMyAction();
  if (isLoading) return <Spinner label="Reading your month" />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const { card, review, can } = data;
  const status = review?.status || "open";
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        {card && <StatusBadge status={status} map={{ ...REVIEW_STATUS, open: { label: card.over ? "Waiting for the review" : "Running month", cls: "bg-slate-100 text-slate-600" }, locked: { label: "Final", cls: "bg-emerald-50 text-emerald-700" } }} />}
      </div>
      {!data.visible ? <EmptyState title="KPI scores are not open yet" text="Your score shows here once management opens it." /> : !card ? <EmptyState title={`No KPI template in ${monthText(month)}`} text="Your department head or HR sets which one you have." /> : (
        <>
          <div className="grid md:grid-cols-2 gap-5 items-start bg-white border border-slate-100 rounded-2xl p-5">
            <Combined card={card} title={`My KPI for ${monthText(month)}`} />
            <Points points={card.points} />
          </div>
          {(can.acknowledge || can.appeal) && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F0F6FF] rounded-2xl px-4 py-3">
              <p className="text-sm text-slate-700">{can.appeal ? `Read your result. You can appeal until ${dateText(`${review.appealUntil}T12:00:00+05:30`)}.` : "Read your result and confirm that you have seen it."}</p>
              <div className="flex gap-2">{can.appeal && <button className={btnGhost} onClick={() => setAsk("appeal")}>Appeal</button>}{can.acknowledge && <button className={btnPrimary} onClick={() => setAsk("acknowledge")}>I have read it</button>}</div>
            </div>
          )}
          {review?.acknowledgedAt && <p className="text-xs text-slate-500">You confirmed this on {dateText(review.acknowledgedAt)}</p>}
          <Appeals appeals={review?.appeals} />
          {review?.note && <Note>Note from your reviewer: {review.note}</Note>}
          <Scorecard card={card} onException={can.exception ? (role, line, event) => setException({ type: "exception", template: role.template, metric: line.family, eventId: event.id, eventTitle: event.title, day: new Date(event.date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) }) : undefined} mine />
        </>
      )}
      {data.adjustments.length > 0 && <div><h3 className="text-sm font-bold text-slate-800 mb-2">Adjustments to my score</h3><AdjustmentList rows={data.adjustments.map((a) => ({ ...a, canWithdraw: a.status === "pending" }))} mine categories={card?.categories} /></div>}
      <ConfirmModal isOpen={Boolean(ask)} onClose={() => setAsk(null)} busy={action.isPending} title={ask === "appeal" ? "Appeal this result" : "Confirm that you have read it"} message={ask === "appeal" ? "Say which KPI is wrong and why. Someone other than the person who approved it will answer." : "You can still appeal after this."} reasonLabel={ask === "appeal" ? "What is wrong" : "Comment (optional)"} reasonRequired={ask === "appeal"} confirmLabel={ask === "appeal" ? "Send appeal" : "I have read it"}
        onConfirm={(text) => action.mutate({ action: ask, data: { month, text, comment: text } }, { onSuccess: () => setAsk(null) })} />
      {exception && <AdjustmentForm own person={{ _id: user._id || user.id, name: `${user.firstName || ""} ${user.lastName || ""}`.trim() }} month={month} card={card} preset={exception} onClose={() => setException(null)} />}
    </div>
  );
};

export default MyScore;
