import { FiBriefcase, FiCheckSquare, FiTrendingUp, FiUser, FiUsers } from "react-icons/fi";

// How the side menu is grouped. Items are listed by routeKey, in display order.
// A new SIDE_MENU item that is not listed here shows in the top list, never hidden.

// Opened many times a day: always visible, no section
const TOP = [
  "dashboard",
  "company-dashboard",
  "reporter-dashboard",
  "projects",
  "board",
  "calendar",
  "messenger",
];

const SECTIONS = [
  {
    key: "tasks",
    title: "Tasks",
    icon: FiCheckSquare,
    items: ["task-on-review", "task-on-publish", "client-review", "task-requests", "tickets"],
  },
  {
    key: "sales",
    title: "Sales",
    icon: FiTrendingUp,
    items: ["leads", "my-calls", "campaigns"],
  },
  {
    key: "people",
    title: "People",
    icon: FiUsers,
    items: ["employees", "attendance", "vacations", "hr"],
  },
  {
    key: "business",
    title: "Business",
    icon: FiBriefcase,
    items: ["accounts", "academy", "website"],
  },
  {
    key: "my-space",
    title: "My Space",
    icon: FiUser,
    items: ["daily-reports", "my-kpi", "incentives", "my-expenses", "my-payslips", "policies", "my-journey"],
  },
];

const BOTTOM = ["settings"];

// A menu this short is easier to scan without sections
const FLAT_LIMIT = 8;

/** Is this menu path the current page, or the parent of it (/projects for /projects/12)? */
export const isPathActive = (pathname, path) =>
  !!path && (pathname === path || (path !== "/" && pathname.startsWith(`${path}/`)));

export const isItemActive = (pathname, item) =>
  isPathActive(pathname, item.path) ||
  (item.children || []).some((child) => isPathActive(pathname, child.path));

/** Split the items a person may see into { top, sections, bottom }. */
export const groupMenu = (menuItems) => {
  // The My Calls page has its own tabs, so the menu does not repeat them
  const items = menuItems.map((item) =>
    item.routeKey === "my-calls" ? { ...item, children: undefined } : item
  );
  if (items.length <= FLAT_LIMIT) return { top: items, sections: [], bottom: [] };

  const pick = (keys) =>
    keys.flatMap((key) => items.filter((item) => item.routeKey === key));

  const top = pick(TOP);
  const bottom = pick(BOTTOM);
  const sections = [];
  SECTIONS.forEach((section) => {
    const sectionItems = pick(section.items);
    // A section holding one page only adds a click
    if (sectionItems.length === 1) top.push(sectionItems[0]);
    else if (sectionItems.length > 1) sections.push({ ...section, items: sectionItems });
  });

  const placed = new Set([...top, ...bottom, ...sections.flatMap((s) => s.items)]);
  top.push(...items.filter((item) => !placed.has(item)));
  return { top, sections, bottom };
};
