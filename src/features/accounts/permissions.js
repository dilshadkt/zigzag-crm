/**
 * Accounts access, tab by tab. The API decides what a user may do and sends it
 * with /accounts/meta; this file holds what the web app needs on top of that:
 * the grid shown in Settings > Safety, and helpers.
 *
 * Mirrors crm-api/services/accounts/permissions.js.
 */

export const ACTIONS = [
  { key: "View", label: "View" },
  { key: "Create", label: "Add" },
  { key: "Edit", label: "Edit" },
  { key: "Delete", label: "Delete" },
];

const CRUD = ["View", "Create", "Edit", "Delete"];

// In the order the tabs appear on the Accounts page
export const ACCOUNTS_TABS = [
  { id: "overview", label: "Overview", actions: ["View"], note: "Company-wide sales, expenses and money owed" },
  { id: "invoices", label: "Invoices", actions: CRUD, note: "Edit includes sending, recording payments and voiding" },
  { id: "proposals", label: "Proposals", actions: CRUD, note: "Turning one into an invoice also needs Invoices Add" },
  { id: "parties", label: "Parties", actions: CRUD, note: "Clients, vendors, investors and staff, with each one's money history" },
  { id: "items", label: "Items", actions: CRUD, note: "The saved item list" },
  { id: "payments", label: "Payments", actions: CRUD, note: "Money received and paid out" },
  { id: "cashBank", label: "Cash & Bank", actions: CRUD, note: "The cash and bank statements, with every payment in and out (salaries too, without names). Add records money moved between cash and bank" },
  { id: "otherIncome", label: "Other Income", actions: CRUD, note: "Interest, commission, rent received and other money earned that is not a sale. Counts in profit" },
  { id: "expenses", label: "Expenses", actions: CRUD, note: "Edit includes approving, marking paid and deciding on employees' expense requests" },
  { id: "purchases", label: "Purchases", actions: CRUD, note: "Goods and assets bought. Edit includes approving" },
  { id: "assets", label: "Assets", actions: CRUD, note: "Asset list and depreciation" },
  { id: "capital", label: "Owner's Capital", actions: CRUD, note: "Capital the owner puts in, drawings and capital taken back. Private: not part of the ready-made levels except Finance head" },
  { id: "payroll", label: "Payroll", actions: ["View", "Edit", "Delete"], note: "View shows every salary. Delete removes approved or paid payrolls" },
  { id: "reports", label: "Reports", actions: ["View"], note: "Profit and loss, GST, cash and bank, client profit" },
  { id: "settings", label: "Settings", actions: ["Edit"], note: "Business details, bank accounts, numbering, payroll rules" },
];

export const GRANULAR_KEYS = ACCOUNTS_TABS.flatMap((tab) => tab.actions.map((action) => tab.id + action));

const CRUD_TABS = ACCOUNTS_TABS.filter((tab) => tab.actions === CRUD).map((tab) => tab.id);

/** A role saved before per-tab control, shown as the equivalent grid. */
const fromLegacy = (g) => {
  const view = ["view", "manageInvoices", "manageProposals", "manageExpenses", "managePayroll", "viewReports", "manageSettings"].some((key) => g[key]);
  const records = g.manageInvoices || g.manageProposals || g.manageExpenses;
  const writes = {
    invoices: g.manageInvoices,
    proposals: g.manageProposals,
    parties: records,
    items: records,
    payments: g.manageInvoices,
    cashBank: g.viewReports && (g.manageInvoices || g.manageExpenses),
    otherIncome: g.manageInvoices,
    expenses: g.manageExpenses,
    purchases: g.manageExpenses,
    assets: g.manageExpenses,
    capital: g.manageExpenses,
  };
  const on = {
    overviewView: view,
    payrollView: g.managePayroll,
    payrollEdit: g.managePayroll,
    payrollDelete: view && g.delete,
    reportsView: g.viewReports,
    settingsEdit: g.manageSettings,
  };
  for (const tab of CRUD_TABS) {
    on[`${tab}View`] = view;
    on[`${tab}Create`] = writes[tab];
    on[`${tab}Edit`] = writes[tab];
    on[`${tab}Delete`] = view && g.delete;
  }
  // The owner's money is private: an old role sees it only if it could manage expenses or read reports
  on.capitalView = view && Boolean(g.manageExpenses || g.viewReports);
  on.capitalDelete = on.capitalView && Boolean(g.delete);
  // The cash and bank statements were part of the reports
  on.cashBankView = Boolean(g.viewReports);
  on.cashBankDelete = Boolean(g.viewReports && g.delete);
  return on;
};

/** The ticked boxes for a position's stored `permissions.accounts`. */
export const accountsGrid = (stored = {}) => {
  const source = stored.granular ? stored : fromLegacy(stored);
  return Object.fromEntries(GRANULAR_KEYS.map((key) => [key, Boolean(source[key])]));
};

/** What to store once the grid has been changed. */
export const storedAccounts = (grid) => ({
  granular: true,
  ...Object.fromEntries(GRANULAR_KEYS.map((key) => [key, Boolean(grid[key])])),
});

/** Ticks or unticks one box: adding to a tab needs seeing it, hiding it removes the rest. */
export const toggleAccounts = (grid, tab, action) => {
  const next = { ...grid, [tab.id + action]: !grid[tab.id + action] };
  if (!tab.actions.includes("View")) return next;
  if (action !== "View" && next[tab.id + action]) next[`${tab.id}View`] = true;
  if (action === "View" && !next[`${tab.id}View`]) {
    tab.actions.forEach((a) => { next[tab.id + a] = false; });
  }
  return next;
};

export const countAccounts = (stored) => GRANULAR_KEYS.filter((key) => accountsGrid(stored)[key]).length;

const keys = (...lists) => lists.flat();
const all = (tabs, actions) => tabs.flatMap((tab) => actions.map((action) => tab + action));
const LISTS = ["overview", "invoices", "proposals", "parties", "items", "payments", "otherIncome", "expenses", "purchases", "assets"];

// Ready-made access levels
export const ACCOUNTS_PRESETS = [
  { id: "viewer", label: "Viewer", desc: "Read only: every tab except Payroll, Reports and Settings", keys: all(LISTS, ["View"]) },
  { id: "entry", label: "Expense entry", desc: "Only the Expenses and Purchases tabs: add and edit", keys: all(["expenses", "purchases"], ["View", "Create", "Edit"]) },
  { id: "accountant", label: "Accountant", desc: "Adds and edits records. No salaries, reports or deleting", keys: keys(all(LISTS.slice(1), ["View", "Create", "Edit"]), "overviewView") },
  { id: "payroll", label: "Payroll manager", desc: "Sees all salaries and runs payroll, reads the other tabs", keys: keys(all(LISTS, ["View"]), "payrollView", "payrollEdit") },
  { id: "head", label: "Finance head", desc: "Everything, including reports, settings and salaries", keys: GRANULAR_KEYS },
];

export const presetGrid = (preset) =>
  Object.fromEntries(GRANULAR_KEYS.map((key) => [key, preset.keys.includes(key)]));

// An asset is also a purchase, so access to either tab covers it
const expenseTabs = (kind) =>
  kind === "asset" ? ["assets", "purchases"] : kind === "purchase" ? ["purchases"] : ["expenses"];

/** May this user do `action` (View, Create, Edit, Delete) on an expense of this kind? */
export const canExpense = (permissions, kind, action) =>
  expenseTabs(kind).some((tab) => permissions[tab + action]);

export const canAnyExpense = (permissions, action) =>
  ["expenses", "purchases", "assets"].some((tab) => permissions[tab + action]);
