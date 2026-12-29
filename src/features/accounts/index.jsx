import React, { useMemo } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AccountsContext } from "./context";
import { useAccountsMeta } from "./hooks/useAccounts";
import { ErrorState, Spinner } from "./components/ui";
import Overview from "./pages/Overview";
import Invoices from "./pages/Invoices";
import InvoiceForm from "./pages/InvoiceForm";
import InvoiceDetail from "./pages/InvoiceDetail";
import Proposals from "./pages/Proposals";
import ProposalForm from "./pages/ProposalForm";
import ProposalDetail from "./pages/ProposalDetail";
import Parties from "./pages/Parties";
import ClientDetail from "./pages/ClientDetail";
import { AccountClientDetail, VendorDetail } from "./pages/PartyDetail";
import Expenses from "./pages/Expenses";
import Payments from "./pages/Payments";
import Assets from "./pages/Assets";
import CashBank from "./pages/CashBank";
import Capital from "./pages/Capital";
import OtherIncome from "./pages/OtherIncome";
import Items from "./pages/Items";
import Staff from "./pages/Staff";
import Investor from "./pages/Investor";
import Payroll from "./pages/Payroll";
import PayrollRun from "./pages/PayrollRun";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";

const Accounts = () => {
  const { data, isLoading, isError, error, refetch } = useAccountsMeta();
  const { pathname } = useLocation();

  const value = useMemo(
    () => ({
      settings: data?.settings || null,
      permissions: data?.permissions || {},
      symbol: data?.settings?.currencySymbol || "₹",
      financialYear: data?.financialYear,
    }),
    [data]
  );

  if (isLoading) return <Spinner />;
  if (isError || !data) {
    return (
      <section className="rounded-2xl bg-white h-full">
        <ErrorState error={error?.message ? error : "You do not have access to the accounts module."} onRetry={refetch} />
      </section>
    );
  }

  const p = value.permissions;
  const tabs = [
    { to: "/accounts", label: "Overview", end: true, show: p.overviewView },
    { to: "/accounts/invoices", label: "Invoices", show: p.invoicesView },
    { to: "/accounts/proposals", label: "Proposals", show: p.proposalsView },
    // `also`: a client's or staff member's page lives under another path but belongs to this tab
    { to: "/accounts/parties", label: "Parties", also: ["/accounts/clients/", "/accounts/staff/", "/accounts/investors/"], show: p.partiesView },
    { to: "/accounts/items", label: "Items", show: p.itemsView },
    { to: "/accounts/payments", label: "Payments", show: p.paymentsView },
    { to: "/accounts/cash-bank", label: "Cash & Bank", show: p.cashBankView },
    { to: "/accounts/other-income", label: "Other Income", show: p.otherIncomeView },
    { to: "/accounts/expenses", label: "Expenses", show: p.expensesView },
    { to: "/accounts/purchases", label: "Purchases", show: p.purchasesView },
    { to: "/accounts/assets", label: "Assets", show: p.assetsView },
    { to: "/accounts/capital", label: "Owner's Capital", show: p.capitalView },
    { to: "/accounts/payroll", label: "Payroll", show: p.payrollView },
    { to: "/accounts/reports", label: "Reports", show: p.reportsView },
    { to: "/accounts/settings", label: "Settings", show: p.settingsEdit },
  ].filter((t) => t.show);
  // Where someone without the Overview tab lands
  const home = tabs[0]?.to;

  return (
    <AccountsContext.Provider value={value}>
      <section className="flex flex-col rounded-2xl overflow-hidden h-full bg-white">
        <header className="px-4 md:px-6 pt-4 border-b border-slate-100 shrink-0">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <h1 className="text-base md:text-lg font-bold text-slate-800">Accounts</h1>
            {value.financialYear && <span className="text-xs text-slate-400">FY {value.financialYear}</span>}
          </div>
          <nav className="flex gap-1 overflow-x-auto hide-scrollbar -mb-px" aria-label="Accounts sections">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  `px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    isActive || t.also?.some((path) => pathname.startsWith(path)) ? "border-[#3F8CFF] text-[#3F8CFF]" : "border-transparent text-slate-500 hover:text-slate-800"
                  }`
                }
              >
                {t.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#FAFCFE]">
          <Routes>
            <Route index element={p.overviewView ? <Overview /> : home ? <Navigate to={home} replace /> : null} />
            {p.invoicesView && (
              <>
                <Route path="invoices" element={<Invoices />} />
                <Route path="invoices/new" element={p.invoicesCreate ? <InvoiceForm /> : <Navigate to="/accounts/invoices" replace />} />
                <Route path="invoices/:id" element={<InvoiceDetail />} />
                <Route path="invoices/:id/edit" element={p.invoicesEdit ? <InvoiceForm /> : <Navigate to="/accounts/invoices" replace />} />
              </>
            )}
            {p.proposalsView && (
              <>
                <Route path="proposals" element={<Proposals />} />
                <Route path="proposals/new" element={p.proposalsCreate ? <ProposalForm /> : <Navigate to="/accounts/proposals" replace />} />
                <Route path="proposals/:id" element={<ProposalDetail />} />
                <Route path="proposals/:id/edit" element={p.proposalsEdit ? <ProposalForm /> : <Navigate to="/accounts/proposals" replace />} />
              </>
            )}
            {p.partiesView && (
              <>
                <Route path="parties" element={<Parties />} />
                {/* Old tab addresses, so saved links still work */}
                <Route path="clients" element={<Navigate to="/accounts/parties?type=client" replace />} />
                <Route path="vendors" element={<Navigate to="/accounts/parties?type=vendor" replace />} />
                <Route path="staff" element={<Navigate to="/accounts/parties?type=staff" replace />} />
                <Route path="clients/:projectId" element={<ClientDetail />} />
                <Route path="staff/:staffId" element={<Staff />} />
                <Route path="investors/:investorId" element={<Investor />} />
                <Route path="vendors/:partyId" element={<VendorDetail />} />
                <Route path="account-clients/:partyId" element={<AccountClientDetail />} />
              </>
            )}
            {p.itemsView && <Route path="items" element={<Items />} />}
            {p.paymentsView && <Route path="payments" element={<Payments />} />}
            {p.cashBankView && <Route path="cash-bank" element={<CashBank />} />}
            {p.otherIncomeView && <Route path="other-income" element={<OtherIncome />} />}
            {p.expensesView && <Route path="expenses" element={<Expenses key="expenses" />} />}
            {p.purchasesView && <Route path="purchases" element={<Expenses key="purchases" view="purchases" />} />}
            {p.assetsView && <Route path="assets" element={<Assets />} />}
            {p.capitalView && <Route path="capital" element={<Capital />} />}
            {p.payrollView && (
              <>
                <Route path="payroll" element={<Payroll />} />
                <Route path="payroll/runs/:id" element={<PayrollRun />} />
              </>
            )}
            {p.reportsView && <Route path="reports" element={<Reports />} />}
            {p.settingsEdit && <Route path="settings" element={<Settings />} />}
            <Route path="*" element={<Navigate to="/accounts" replace />} />
          </Routes>
        </div>
      </section>
    </AccountsContext.Provider>
  );
};

export default Accounts;
