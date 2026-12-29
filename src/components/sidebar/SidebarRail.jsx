import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { groupMenu, isItemActive, isPathActive } from "./menuSections";

const CLOSE_DELAY = 150; // time to move the pointer from the icon to the pop-out

/** One icon. With several pages behind it, it opens a pop-out list; otherwise it is a link. */
const RailEntry = ({ entry, pathname, getTaskCount, onNavigate }) => {
  const { title, icon: Icon, links, count, isActive } = entry;
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const closeTimer = useRef(null);
  const focusFirst = useRef(false);
  const [position, setPosition] = useState(null);

  const open = () => {
    clearTimeout(closeTimer.current);
    const rect = buttonRef.current.getBoundingClientRect();
    const height = links.length ? links.length * 40 + 52 : 36;
    setPosition({
      left: rect.right + 6,
      top: Math.max(8, Math.min(rect.top, window.innerHeight - height - 8)),
    });
  };
  const close = () => {
    clearTimeout(closeTimer.current);
    setPosition(null);
  };
  const closeSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPosition(null), CLOSE_DELAY);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const isOpen = !!position;
  useEffect(() => {
    if (!isOpen) return undefined;
    if (focusFirst.current) {
      focusFirst.current = false;
      panelRef.current?.querySelector("button")?.focus();
    }
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (panelRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
      setPosition(null);
    };
    const onPointerDown = (event) => {
      if (buttonRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return;
      setPosition(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen]);

  const go = (path) => {
    close();
    onNavigate(path);
  };

  const handleClick = (event) => {
    if (!links.length) {
      go(entry.path);
      return;
    }
    // detail is 0 when the click came from the keyboard
    focusFirst.current = event.detail === 0;
    open();
  };

  return (
    <li onMouseEnter={open} onMouseLeave={closeSoon}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        aria-label={title}
        aria-haspopup={links.length ? "true" : undefined}
        aria-expanded={links.length ? isOpen : undefined}
        className={`relative w-full h-11 flexCenter rounded-[10px] hover:bg-[#ECF3FF] hover:text-[#3F8CFF] ${
          isActive ? "bg-[#ECF3FF] text-[#3F8CFF]" : ""
        }`}
      >
        <Icon className="text-lg shrink-0" />
        {count > 0 && (
          <span className="absolute top-2.5 left-1/2 ml-1.5 w-2 h-2 rounded-full bg-red-500" />
        )}
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            style={position}
            onMouseEnter={() => clearTimeout(closeTimer.current)}
            onMouseLeave={closeSoon}
            className={`fixed z-[900] bg-white text-[#7D8592] shadow-xl border border-gray-100 ${
              links.length
                ? "w-56 max-h-[calc(100vh-16px)] overflow-y-auto rounded-[14px] p-2"
                : "rounded-[10px] px-3 py-2 text-xs whitespace-nowrap pointer-events-none"
            }`}
          >
            {links.length === 0 ? (
              title
            ) : (
              <>
                <p className="px-3 py-1.5 text-xs font-semibold">{title}</p>
                <ul>
                  {links.map((link) => {
                    const linkCount = getTaskCount(link) || 0;
                    return (
                      <li key={link.path}>
                        <button
                          type="button"
                          onClick={() => go(link.path)}
                          className={`w-full h-10 px-3 flexStart gap-x-3 rounded-[8px] text-[13px] text-left hover:bg-[#ECF3FF] hover:text-[#3F8CFF] ${
                            isPathActive(pathname, link.path) ? "text-[#3F8CFF] font-medium" : ""
                          }`}
                        >
                          <span className="flex-1">{link.title}</span>
                          {linkCount > 0 && (
                            <span className="bg-red-500 text-white text-[10px] px-1 py-0.5 rounded-full min-w-[16px] text-center">
                              {linkCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>,
          document.body
        )}
    </li>
  );
};

/** The narrow menu: one icon per top page and per section. */
const SidebarRail = ({ items, pathname, getTaskCount, onNavigate }) => {
  const { top, sections, bottom } = groupMenu(items);

  const fromItem = (item) => ({
    key: item.title,
    title: item.title,
    icon: item.icon,
    path: item.path,
    links: item.children || [],
    count: getTaskCount(item) || 0,
    isActive: isItemActive(pathname, item),
  });
  const fromSection = (section) => ({
    key: section.key,
    title: section.title,
    icon: section.icon,
    links: section.items,
    count: section.items.reduce((sum, item) => sum + (getTaskCount(item) || 0), 0),
    isActive: section.items.some((item) => isItemActive(pathname, item)),
  });

  return (
    <ul className="flex flex-col gap-y-0.5 text-[#7D8592]">
      {[...top.map(fromItem), ...sections.map(fromSection), ...bottom.map(fromItem)].map(
        ({ key, ...entry }) => (
          <RailEntry
            key={key}
            entry={entry}
            pathname={pathname}
            getTaskCount={getTaskCount}
            onNavigate={onNavigate}
          />
        )
      )}
    </ul>
  );
};

export default SidebarRail;
