import React, { useMemo, useState } from "react";
import CashBookReport from "../components/CashBookReport";
import { TransferButtons } from "../components/CashTransfer";
import { DivisionFilter } from "../components/Division";
import { useAccountsContext } from "../context";
import { BANK_METHODS, rangePresets } from "../utils/format";
import { DateRangeFilter, PageHeader, SegmentedTabs, inputCls } from "../components/ui";

const BOOKS = [
  { value: "bank", label: "Bank" },
  { value: "cash", label: "Cash" },
];

/** The company's own bank and cash statements, and moving money between the two. */
const CashBank = () => {
  const { settings } = useAccountsContext();
  const fyStartMonth = settings?.financialYearStartMonth || 4;
  const presets = useMemo(() => rangePresets(fyStartMonth), [fyStartMonth]);
  const [book, setBook] = useState("bank");
  const [division, setDivision] = useState("");
  const [method, setMethod] = useState("");
  const [range, setRange] = useState(() => {
    const { from, to } = presets.find((p) => p.key === "fy");
    return { from, to };
  });

  return (
    <div>
      <PageHeader
        title="Cash & Bank"
        subtitle="Every payment in and out, like a bank statement, from the company's own records."
        actions={<TransferButtons division={division} />}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs tabs={BOOKS} value={book} onChange={setBook} />
        <DivisionFilter value={division} onChange={setDivision} />
      </div>
      <div className="mb-4">
        <DateRangeFilter value={range} onChange={setRange} fyStartMonth={fyStartMonth}>
          {book === "bank" && (
            <select className={`${inputCls} !w-auto !py-1.5 !text-xs`} value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Method">
              <option value="">All methods</option>
              {BANK_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          )}
        </DateRangeFilter>
      </div>
      <CashBookReport key={book} book={book} range={range} division={division} method={book === "bank" ? method : ""} />
    </div>
  );
};

export default CashBank;
