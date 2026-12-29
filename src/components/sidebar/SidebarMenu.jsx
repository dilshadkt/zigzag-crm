import React, { useState } from "react";
import { MdKeyboardArrowDown, MdKeyboardArrowRight } from "react-icons/md";
import SidebarMenuItem from "./SidebarMenuItem";
import { groupMenu, isItemActive } from "./menuSections";
import { useOpenSections } from "./useOpenSections";

/** The full-width menu, in sections. Used by the desktop sidebar and the phone drawer. */
const SidebarMenu = ({ items, pathname, getTaskCount, onNavigate }) => {
  const { top, sections, bottom } = groupMenu(items);
  const { activeKey, isSectionOpen, toggleSection } = useOpenSections(sections, pathname);

  // Items with sub-pages (Dashboard, Settings)
  const [openMenus, setOpenMenus] = useState(() =>
    Object.fromEntries(
      items
        .filter((item) => item.children && isItemActive(pathname, item))
        .map((item) => [item.title, true])
    )
  );
  const toggleMenu = (title) =>
    setOpenMenus((prev) => ({ ...prev, [title]: !prev[title] }));

  const renderItem = (item) => (
    <SidebarMenuItem
      key={item.title}
      item={item}
      isActive={isItemActive(pathname, item)}
      isOpen={openMenus[item.title]}
      hasChildren={item.children?.length > 0}
      taskCount={getTaskCount(item)}
      onToggle={toggleMenu}
      onNavigate={onNavigate}
      pathname={pathname}
      getTaskCount={getTaskCount}
    />
  );

  if (items.length === 0) {
    return (
      <p className="px-2 py-[10px] text-[#7D8592] text-[13px]">No accessible menu items</p>
    );
  }

  return (
    <ul className="flex flex-col gap-y-0.5 text-[#7D8592]">
      {top.map(renderItem)}
      {sections.map((section) => {
        const isOpen = isSectionOpen(section.key);
        const isCurrent = section.key === activeKey;
        // Waiting work must stay visible when its section is folded
        const hiddenCount = isOpen
          ? 0
          : section.items.reduce((sum, item) => sum + (getTaskCount(item) || 0), 0);
        return (
          <li key={section.key}>
            <button
              type="button"
              onClick={() => toggleSection(section.key)}
              aria-expanded={isOpen}
              className={`w-full px-2 py-1.5 flexStart gap-x-3.5 rounded-[10px] text-[13px] font-semibold hover:bg-[#ECF3FF] hover:text-[#3F8CFF] transition-colors ${
                isCurrent && !isOpen ? "bg-[#ECF3FF] text-[#3F8CFF]" : ""
              }`}
            >
              <section.icon className="text-lg shrink-0" />
              <span className="flex-1 text-left whitespace-nowrap">{section.title}</span>
              {hiddenCount > 0 && (
                <span className="bg-red-500 text-white text-xs font-normal px-1 py-0.5 rounded-full min-w-[20px] text-center">
                  {hiddenCount}
                </span>
              )}
              {isOpen ? (
                <MdKeyboardArrowDown className="text-xl text-gray-400" />
              ) : (
                <MdKeyboardArrowRight className="text-xl text-gray-400" />
              )}
            </button>
            {isOpen && (
              <ul className="flex flex-col gap-y-0.5 mt-0.5 pl-4">{section.items.map(renderItem)}</ul>
            )}
          </li>
        );
      })}
      {bottom.map(renderItem)}
    </ul>
  );
};

export default SidebarMenu;
