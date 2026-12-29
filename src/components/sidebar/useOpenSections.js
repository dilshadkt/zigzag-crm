import { useState } from "react";
import { isItemActive } from "./menuSections";

const STORAGE_KEY = "sidebar-open-sections";

const readSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

/**
 * Which menu sections are open. The section of the current page opens by itself
 * and closes again on leaving it; the ones a person opens are remembered.
 */
export const useOpenSections = (sections, pathname) => {
  const [opened, setOpened] = useState(readSaved);
  // The current page's section, when the person has folded it away
  const [folded, setFolded] = useState(null);

  const activeKey =
    sections.find((s) => s.items.some((item) => isItemActive(pathname, item)))?.key || null;
  if (folded && folded !== activeKey) setFolded(null);

  const isSectionOpen = (key) =>
    key === activeKey ? folded !== key : opened.includes(key);

  const toggleSection = (key) => {
    const willOpen = !isSectionOpen(key);
    if (key === activeKey) setFolded(willOpen ? null : key);
    const next = opened.filter((k) => k !== key);
    if (willOpen) next.push(key);
    setOpened(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  return { activeKey, isSectionOpen, toggleSection };
};
