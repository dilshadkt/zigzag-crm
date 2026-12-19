import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiEdit2 } from "react-icons/fi";
import { useAccountsContext } from "../context";
import { useAccountClients, usePartyStatement, useVendors } from "../hooks/useAccounts";
import { ErrorState, PageHeader, Spinner, btnGhost } from "../components/ui";
import PartyStatement from "../components/PartyStatement";
import VendorDrawer from "../components/VendorDrawer";
import ClientDrawer from "../components/ClientDrawer";

/**
 * A vendor's, or a client-without-a-project's, page: every transaction with them
 * in one statement. Clients that are projects have this as a tab on their own page.
 *   type  "vendor" | "accountClient"
 */
const PartyDetailPage = ({ type, id }) => {
  const navigate = useNavigate();
  const { permissions } = useAccountsContext();
  const party = { type, id };
  const { data, isLoading, isError, error, refetch } = usePartyStatement(party);
  const [editing, setEditing] = useState(false);
  const isVendor = type === "vendor";
  // The edit drawers take the full record, as the Parties list has it
  const vendorList = useVendors(undefined, isVendor && editing);
  const clientList = useAccountClients(undefined, !isVendor && editing);
  const canEdit = isVendor ? permissions.vendorsEdit : permissions.clientsEdit;

  if (isLoading) return <Spinner />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const info = data.party;
  const record = editing
    ? (isVendor ? vendorList.data?.vendors : clientList.data?.clients)?.find((r) => r._id === id) || null
    : null;
  const sub = [isVendor ? "Vendor" : "Client, no project", info.contactName, info.phone || info.email, info.gstin && `GSTIN ${info.gstin}`].filter(Boolean).join(" · ");

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title={info.name}
        subtitle={sub}
        onBack={() => navigate(`/accounts/parties?type=${isVendor ? "vendor" : "client"}`)}
        actions={canEdit && <button className={btnGhost} onClick={() => setEditing(true)}><FiEdit2 /> Edit details</button>}
      />
      {info.convertedTo && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This client became a project. Its records moved there.{" "}
          <button className="font-semibold underline" onClick={() => navigate(`/accounts/clients/${info.convertedTo}`)}>Open the project</button>
        </p>
      )}
      <PartyStatement party={party} partyValue={`${isVendor ? "vendor" : "account"}:${id}`} name={info.name} />

      {isVendor
        ? <VendorDrawer isOpen={editing && !!record} vendor={record} onClose={() => setEditing(false)} />
        : <ClientDrawer isOpen={editing && !!record} client={record} onClose={() => setEditing(false)} />}
    </div>
  );
};

export const VendorDetail = () => {
  const { partyId } = useParams();
  return <PartyDetailPage key={partyId} type="vendor" id={partyId} />;
};

export const AccountClientDetail = () => {
  const { partyId } = useParams();
  return <PartyDetailPage key={partyId} type="accountClient" id={partyId} />;
};
