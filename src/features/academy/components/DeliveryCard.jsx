import React from "react";
import { Card } from "../../accounts/components/ui";
import { useDelivery } from "../hooks/useAcademy";
import { fmtDay } from "../utils";

const Count = ({ value, bad }) => <span className={`tabular-nums ${bad && value ? "font-bold text-red-600" : "text-slate-600"}`}>{value}</span>;

/** How each ongoing batch is getting on against its planned classes. */
const DeliveryCard = () => {
  const { data } = useDelivery();
  const batches = (data?.batches || []).filter((b) => b.classes || b.coverage !== null);
  if (!batches.length) return null;
  return (
    <Card title="Batch delivery">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]" data-testid="delivery">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              <th className="font-semibold pb-2">Batch</th>
              <th className="font-semibold pb-2">Syllabus</th>
              <th className="font-semibold pb-2">Classes held</th>
              <th className="font-semibold pb-2" title="Held, but attendance is not marked">Not marked</th>
              <th className="font-semibold pb-2" title="Past classes neither started nor marked">Not taught</th>
              <th className="font-semibold pb-2">Moved</th>
              <th className="font-semibold pb-2">Last planned class</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {batches.map((b) => (
              <tr key={b._id}>
                <td className="py-2 pr-3">
                  <span className="font-semibold text-slate-700">{b.name}</span>
                  <span className="block text-xs text-slate-400">
                    {b.course}
                    {b.trainer ? ` · ${b.trainer}` : ""}
                  </span>
                </td>
                <td className="py-2">{b.coverage === null ? "—" : `${b.coverage}%`}</td>
                <td className="py-2">
                  {b.held} of {b.classes}
                </td>
                <td className="py-2">
                  <Count value={b.notMarked} bad />
                </td>
                <td className="py-2">
                  <Count value={b.missed} bad />
                </td>
                <td className="py-2">
                  <Count value={b.moved} />
                </td>
                <td className={`py-2 ${b.late ? "font-semibold text-red-600" : "text-slate-600"}`}>
                  {fmtDay(b.expectedEnd)}
                  {b.late ? <span className="block text-xs font-normal">after batch end {fmtDay(b.batchEnd)}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export default DeliveryCard;
