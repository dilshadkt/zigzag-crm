import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, ConfirmModal, ErrorState, Spinner, StatusBadge, btnGhost } from "../accounts/components/ui";
import { fmtMoney } from "../accounts/utils/format";
import { Box, MonthPicker, Note } from "../kpi/components";
import { dateText, monthText, thisMonth } from "../kpi/utils";
import { useAppeal, useMine } from "./api";
import { Lines, MONTH_STATUS, Money } from "./shared";

/** A staff member's own commission, and nobody else's. */
const Mine = () => {
  const [params, setParams] = useSearchParams();
  const month = params.get("month") || thisMonth();
  const { data, isLoading, isError, error, refetch } = useMine(month);
  const [asking, setAsking] = useState(false);
  const appeal = useAppeal();
  const pick = <MonthPicker value={month} onChange={(m) => setParams({ tab: "mine", month: m }, { replace: true })} />;
  if (isLoading) return <Spinner />;
  if (isError) return <>{pick}<ErrorState error={error} onRetry={refetch} /></>;
  const { total } = data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {pick}
        <StatusBadge status={data.status} map={MONTH_STATUS} />
        {data.canAppeal && <button className={`${btnGhost} ml-auto`} onClick={() => setAsking(true)}>Something is wrong</button>}
      </div>
      {data.pilot ? <Note tone="amber">Preview only: this amount is not paid.</Note> : data.status === "approved" ? data.payrollMonth && <Note>Added to the {monthText(data.payrollMonth)} payroll.</Note> : <Note>Not final. It can change until it is approved.</Note>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Box label="Total" value={fmtMoney(total?.payable || 0)} />
        <Box label="Commission" value={fmtMoney(total?.commission || 0)} />
        <Box label="Corrections" value={<Money value={(total?.corrections || 0) + (total?.carriedIn || 0)} />} sub={total?.carryOut < 0 ? `${fmtMoney(-total.carryOut)} comes off your next incentive, not your salary` : undefined} />
        <Box label="Team pool" value={fmtMoney(total?.pool || 0)} sub={data.share?.reason} />
      </div>
      <Card title="Your sales" padded={false}><Lines lines={data.lines} /></Card>
      {data.waiting.length > 0 && (
        <Card title="Waiting for more of the fee">
          <ul className="space-y-1 text-sm text-slate-700">{data.waiting.map((w, i) => <li key={i}>{w.customer}: counts once {fmtMoney(w.need)} is collected</li>)}</ul>
        </Card>
      )}
      {data.appeals.length > 0 && (
        <Card title="Your questions">
          <ul className="space-y-3 text-sm">{data.appeals.map((a) => <li key={a._id}><p className="text-slate-800">{a.text}</p><p className="text-xs text-slate-500">{a.status === "open" ? "Waiting for an answer" : `${a.answeredBy}, ${dateText(a.answeredAt)}: ${a.answer}`}</p></li>)}</ul>
        </Card>
      )}
      <ConfirmModal isOpen={asking} onClose={() => setAsking(false)} busy={appeal.isPending} title={`Ask about ${monthText(month)}`} message={`You can ask until ${dateText(`${data.appealUntil}T12:00:00Z`)}.`} reasonLabel="What is wrong?" reasonRequired confirmLabel="Send" onConfirm={(text) => appeal.mutate({ month, text }, { onSuccess: () => setAsking(false) })} />
    </div>
  );
};

export default Mine;
