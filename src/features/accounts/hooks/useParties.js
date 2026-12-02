import { useMemo } from "react";
import { useAccountClients, useClientLookup, useInvestors, useVendors } from "./useAccounts";

// A party is a client, a vendor or an investor. A select holds it as "client:<id>" (a project),
// "account:<id>" (a client without a project), "vendor:<id>" or "investor:<id>". Staff are
// chosen in the Staff section, as "staff:<id>".

/** Clients, vendors and (for Payments) investors as one alphabetical list of select options. */
export const usePartyOptions = (enabled = true, { investors = false } = {}) => {
  const { data: clients } = useClientLookup(enabled);
  const { data: vendors } = useVendors(undefined, enabled);
  const { data: others } = useAccountClients(undefined, enabled);
  const { data: investorData } = useInvestors(undefined, enabled && investors);
  return useMemo(
    () =>
      [
        ...(clients?.clients || []).map((c) => ({ value: `client:${c._id}`, label: c.name, hint: "Client" })),
        ...(others?.clients || []).map((c) => ({ value: `account:${c._id}`, label: c.name, hint: "Client" })),
        ...(vendors?.vendors || []).map((v) => ({ value: `vendor:${v._id}`, label: v.name, hint: "Vendor" })),
        ...(investors ? (investorData?.investors || []).map((i) => ({ value: `investor:${i._id}`, label: i.name, hint: "Investor" })) : []),
      ].sort((a, b) => a.label.localeCompare(b.label)),
    [clients, others, vendors, investors, investorData]
  );
};

/** A select value -> the API field it belongs in: { project }, { accountClient }, { vendor }, { staff } or { investor }. */
export const splitParty = (value) => {
  if (!value) return {};
  const [type, id] = value.split(":");
  if (type === "vendor") return { vendor: id };
  if (type === "staff") return { staff: id };
  if (type === "investor") return { investor: id };
  return type === "account" ? { accountClient: id } : { project: id };
};
