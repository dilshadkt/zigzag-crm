import apiClient from "../../../api/client";
import axios from "axios";

const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false)
  );

const get = async (url, params) => (await apiClient.get(`/accounts${url}`, { params: clean(params) })).data;
const post = async (url, body) => (await apiClient.post(`/accounts${url}`, body || {})).data;
const put = async (url, body) => (await apiClient.put(`/accounts${url}`, body || {})).data;
const patch = async (url, body) => (await apiClient.patch(`/accounts${url}`, body || {})).data;
const del = async (url) => (await apiClient.delete(`/accounts${url}`)).data;

const origin = () => (typeof window !== "undefined" ? window.location.origin : "");

export const accountsApi = {
  meta: () => get("/meta"),
  settings: () => get("/settings"),
  saveSettings: (data) => put("/settings", data),
  lookupClients: () => get("/lookups/clients"),
  lookupEmployees: () => get("/lookups/employees"),

  clients: (params) => get("/clients", params),
  client: (id) => get(`/clients/${id}`),
  saveBilling: (id, data) => put(`/clients/${id}/billing`, data),
  clientCosting: (id, params) => get(`/clients/${id}/costing`, params),

  invoices: (params) => get("/invoices", params),
  invoiceStats: (params) => get("/invoices/stats", params),
  invoice: (id) => get(`/invoices/${id}`),
  createInvoice: (data) => post("/invoices", data),
  updateInvoice: (id, data) => put(`/invoices/${id}`, data),
  deleteInvoice: (id) => del(`/invoices/${id}`),
  sendInvoice: (id, data) => post(`/invoices/${id}/send`, { ...data, baseUrl: origin() }),
  markInvoiceSent: (id) => post(`/invoices/${id}/mark-sent`),
  invoiceLink: (id) => get(`/invoices/${id}/share-link`, { baseUrl: origin() }),
  addPayment: (id, data) => post(`/invoices/${id}/payments`, data),
  // Setting off the same person's purchase/expense bills against a sales invoice
  setOffBills: (id) => get(`/invoices/${id}/set-off-bills`),
  setOffInvoices: (expenseId) => get(`/expenses/${expenseId}/set-off-invoices`),
  addSetOff: (id, data) => post(`/invoices/${id}/set-offs`, data),
  removeSetOff: (id, entryId) => del(`/invoices/${id}/set-offs/${entryId}`),
  // A vendor or staff member who is also a client. who: { vendor } or { staff }
  partyLink: (who) => get("/party-links", who),
  setPartyLink: (data) => put("/party-links", data),
  updateInvoicePayment: (id, paymentId, data) => put(`/invoices/${id}/payments/${paymentId}`, data),
  removePayment: (id, paymentId) => del(`/invoices/${id}/payments/${paymentId}`),
  voidInvoice: (id, reason) => post(`/invoices/${id}/void`, { reason }),
  setInvoiceTemplate: (id, templateId) => patch(`/invoices/${id}/template`, { templateId }),
  setProposalTemplate: (id, templateId) => patch(`/proposals/${id}/template`, { templateId }),
  duplicateInvoice: (id) => post(`/invoices/${id}/duplicate`),
  setRecurring: (id, data) => put(`/invoices/${id}/recurring`, data),
  runRecurring: (id) => post(`/invoices/${id}/recurring/run`),

  proposals: (params) => get("/proposals", params),
  proposalStats: () => get("/proposals/stats"),
  proposal: (id) => get(`/proposals/${id}`),
  createProposal: (data) => post("/proposals", data),
  updateProposal: (id, data) => put(`/proposals/${id}`, data),
  deleteProposal: (id) => del(`/proposals/${id}`),
  sendProposal: (id, data) => post(`/proposals/${id}/send`, { ...data, baseUrl: origin() }),
  proposalLink: (id) => get(`/proposals/${id}/share-link`, { baseUrl: origin() }),
  setProposalStatus: (id, data) => patch(`/proposals/${id}/status`, data),
  duplicateProposal: (id) => post(`/proposals/${id}/duplicate`),
  convertProposal: (id, data) => post(`/proposals/${id}/convert`, data),

  expenses: (params) => get("/expenses", params),
  payments: (params) => get("/payments", params),
  // payee: { vendor } or { staff }
  openExpenses: (payee) => get("/payments/open-expenses", payee),
  // client: { project } or { accountClient }
  openInvoices: (client) => get("/payments/open-invoices", client),
  // { expense } or { invoice }: payments that could be tied to it
  linkablePayments: (target) => get("/payments/linkable", target),
  createPayment: (data) => post("/payments", data),
  updatePayment: (id, data) => put(`/payments/${id}`, data),
  deletePayment: (id) => del(`/payments/${id}`),
  investors: (params) => get("/investors", params),
  investor: (id) => get(`/investors/${id}`),
  createInvestor: (data) => post("/investors", data),
  updateInvestor: (id, data) => put(`/investors/${id}`, data),
  deleteInvestor: (id) => del(`/investors/${id}`),
  // Other income: money earned that is not a sale
  otherIncome: (params) => get("/other-income", params),
  createOtherIncome: (data) => post("/other-income", data),
  updateOtherIncome: (id, data) => put(`/other-income/${id}`, data),
  deleteOtherIncome: (id) => del(`/other-income/${id}`),
  // Own money moved between cash and the bank; listed in the cash and bank books
  createCashTransfer: (data) => post("/cash-transfers", data),
  updateCashTransfer: (id, data) => put(`/cash-transfers/${id}`, data),
  deleteCashTransfer: (id) => del(`/cash-transfers/${id}`),
  // The owner's capital: money put in, drawings, capital taken back
  capital: (params) => get("/capital", params),
  createCapital: (data) => post("/capital", data),
  updateCapital: (id, data) => put(`/capital/${id}`, data),
  deleteCapital: (id) => del(`/capital/${id}`),
  expenseDescriptions: () => get("/expenses/descriptions"),
  createExpense: (data) => post("/expenses", data),
  updateExpense: (id, data) => put(`/expenses/${id}`, data),
  setExpenseStatus: (id, data) => patch(`/expenses/${id}/status`, data),
  deleteExpense: (id) => del(`/expenses/${id}`),
  addExpenseCategory: (name) => post("/expenses/categories", { name }),
  removeExpenseCategory: (name) => del(`/expenses/categories?name=${encodeURIComponent(name)}`),

  // Clients added here that are not projects
  accountClients: (params) => get("/account-clients", params),
  createAccountClient: (data) => post("/account-clients", data),
  updateAccountClient: (id, data) => put(`/account-clients/${id}`, data),
  deleteAccountClient: (id) => del(`/account-clients/${id}`),

  expense: (id) => get(`/expenses/${id}`),

  // One party's statement and opening balance. type: vendor | project | accountClient
  partyStatement: ({ type, id }) => get(`/parties/${type}/${id}/statement`),
  setPartyOpening: ({ type, id, data }) => put(`/parties/${type}/${id}/opening`, data),

  items: (params) => get("/items", params),
  createItem: (data) => post("/items", data),
  updateItem: (id, data) => put(`/items/${id}`, data),
  deleteItem: (id) => del(`/items/${id}`),

  staff: () => get("/staff"),
  staffMember: (id) => get(`/staff/${id}`),
  updateStaff: (id, data) => put(`/staff/${id}`, data),
  staffVendorMatches: () => get("/staff/vendor-matches"),
  moveVendorToStaff: (id, vendorId) => post(`/staff/${id}/move-vendor`, { vendorId }),

  assets: (params) => get("/assets", params),
  assetSchedule: (id) => get(`/assets/${id}/schedule`),

  vendors: (params) => get("/vendors", params),
  createVendor: (data) => post("/vendors", data),
  updateVendor: (id, data) => put(`/vendors/${id}`, data),
  deleteVendor: (id) => del(`/vendors/${id}`),

  salaries: () => get("/payroll/salaries"),
  salary: (employeeId) => get(`/payroll/salaries/${employeeId}`),
  saveSalary: (employeeId, data) => put(`/payroll/salaries/${employeeId}`, data),
  runs: () => get("/payroll/runs"),
  run: (id) => get(`/payroll/runs/${id}`),
  createRun: (month) => post("/payroll/runs", { month }),
  regenerateRun: (id) => post(`/payroll/runs/${id}/regenerate`),
  deleteRun: (id) => del(`/payroll/runs/${id}`),
  editRun: (id) => post(`/payroll/runs/${id}/edit`),
  approveRun: (id) => post(`/payroll/runs/${id}/approve`),
  payRun: (id, data) => post(`/payroll/runs/${id}/pay`, data),
  payslip: (id) => get(`/payroll/payslips/${id}`),
  updatePayslip: (id, data) => patch(`/payroll/payslips/${id}`, data),
  payPayslip: (id, data) => post(`/payroll/payslips/${id}/pay`, data),
  removePayslipPayment: (id, paymentId) => del(`/payroll/payslips/${id}/payments/${paymentId}`),
  releasePayslip: (id) => post(`/payroll/payslips/${id}/release`),
  bankSheet: (month) => get("/payroll/bank-sheet", { month }),
  advances: (params) => get("/payroll/advances", params),
  createAdvance: (data) => post("/payroll/advances", data),
  updateAdvance: (id, data) => put(`/payroll/advances/${id}`, data),
  deleteAdvance: (id) => del(`/payroll/advances/${id}`),
  salaryAllocations: (month) => get("/payroll/allocations", { month }),
  saveSalaryAllocations: (data) => put("/payroll/allocations", data),

  // Employee expense requests: one's own, then what Accounts decides on
  myExpenseRequests: (params) => get("/my-expense-requests", params),
  createExpenseRequest: (data) => post("/my-expense-requests", data),
  updateExpenseRequest: (id, data) => put(`/my-expense-requests/${id}`, data),
  withdrawExpenseRequest: (id) => post(`/my-expense-requests/${id}/withdraw`),
  addExpenseRequestBills: (id, attachments) => post(`/my-expense-requests/${id}/bills`, { attachments }),
  expenseRequests: (params) => get("/expense-requests", params),
  approveExpenseRequest: (id, data) => post(`/expense-requests/${id}/approve`, data),
  rejectExpenseRequest: (id, reason) => post(`/expense-requests/${id}/reject`, { reason }),
  myPayslips: () => get("/my-payslips"),
  myPayslip: (id) => get(`/my-payslips/${id}`),

  dashboard: (params) => get("/reports/dashboard", params),
  trend: (params) => get("/reports/trend", params),
  pnl: (params) => get("/reports/pnl", params),
  salesReport: (params) => get("/reports/sales", params),
  receivables: (params) => get("/reports/receivables", params),
  gst: (params) => get("/reports/gst", params),
  payrollReport: (params) => get("/reports/payroll", params),
  expenseReport: (params) => get("/reports/expenses", params),
  clientProfit: (params) => get("/reports/client-profit", params),
  directShared: (params) => get("/reports/direct-shared", params),
  costMonth: (month) => get(`/reports/cost-allocation/${month}`),
  saveCostRules: (month, data) => put(`/reports/cost-allocation/${month}/rules`, data),
  setCostCheck: (month, data) => post(`/reports/cost-allocation/${month}/checks`, data),
  approveCostMonth: (month, fingerprint) => post(`/reports/cost-allocation/${month}/approve`, { fingerprint }),
  reopenCostMonth: (month, reason) => post(`/reports/cost-allocation/${month}/reopen`, { reason }),
  costApproval: (month, id) => get(`/reports/cost-allocation/${month}/approvals/${id}`),
  // book: "cash" or "bank"
  cashBook: (book, params) => get(`/reports/${book}`, params),
};

// Public share links use no auth header, so they bypass the signed-in client
const publicBase = () =>
  apiClient.defaults.baseURL.replace(/\/$/, "") + "/public/accounts";

export const publicApi = {
  view: async (type, token) => (await axios.get(`${publicBase()}/${type}/${token}`)).data,
  respond: async (token, data) => (await axios.post(`${publicBase()}/proposal/${token}/respond`, data)).data,
};
