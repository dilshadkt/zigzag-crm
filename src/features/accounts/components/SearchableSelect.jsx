import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { FiCheck, FiChevronDown, FiPlus, FiSearch, FiX } from "react-icons/fi";
import { inputCls } from "./ui";

/**
 * A select box you can search and drive from the keyboard.
 *
 * Closed:  Enter / Space / Arrow Down opens it, or just start typing to search.
 * Open:    Arrow Up/Down (Home/End) move, Enter picks, Esc closes, Tab leaves.
 *
 * options: [{ value, label, hint? }]. Pass `onCreate(query)` to show an
 * "Add new" row at the bottom (`createRequiresQuery` shows it only once something
 * is typed), `extraActions` ([{ label, onSelect(query) }]) for more such rows, `onRemove(option)` to show a remove button on each row (an option
 * with `removable: false` keeps it hidden), and `clearLabel` to allow picking
 * "nothing".
 *
 * `multiple`: `value` is an array of values and `onChange` gets the new array. Picking a row
 * ticks or unticks it and the list stays open; the clear row empties it. `summary(values)` is
 * the text on the button once something is ticked.
 */
const SearchableSelect = ({
  value,
  onChange,
  options,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  clearLabel,
  onCreate,
  createLabel = "Add new",
  createRequiresQuery = false,
  extraActions,
  onRemove,
  removeLabel = "Remove",
  emptyText = "No matches",
  disabled = false,
  multiple = false,
  summary = (values) => `${values.length} selected`,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  const picked = multiple ? (Array.isArray(value) ? value : []) : [];
  const selected = multiple ? (picked.length ? { label: summary(picked) } : undefined) : options.find((o) => o.value === value);

  // Everything the list can show, in order: clear row, matches, create row
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? options.filter((o) => `${o.label} ${o.hint || ""}`.toLowerCase().includes(q))
      : options;
    const out = [];
    if (clearLabel && !q) out.push({ kind: "clear", value: "", label: clearLabel });
    matches.forEach((o) => out.push({ kind: "option", ...o }));
    // Don't offer to add something that is already in the list
    const exact = matches.some((o) => o.label.toLowerCase() === q);
    const addRow = (label, key, run) =>
      out.push({ kind: "create", key, run, label: q ? `${label} "${query.trim()}"` : `${label}…` });
    if (!exact && (q || !createRequiresQuery)) {
      if (onCreate) addRow(createLabel, "create", onCreate);
      (extraActions || []).forEach((a, i) => addRow(a.label, `create-${i}`, a.onSelect));
    }
    return out;
  }, [options, query, clearLabel, onCreate, createLabel, createRequiresQuery, extraActions]);

  const close = (refocus = true) => {
    setOpen(false);
    setQuery("");
    if (refocus) buttonRef.current?.focus();
  };

  const openList = (initialQuery = "") => {
    if (disabled) return;
    setQuery(initialQuery);
    const index = initialQuery || multiple ? 0 : Math.max(0, options.findIndex((o) => o.value === value) + (clearLabel ? 1 : 0));
    setActive(index);
    setOpen(true);
  };

  const choose = (row) => {
    if (!row) return;
    if (row.kind === "create") {
      const q = query.trim();
      close(false);
      row.run(q);
      return;
    }
    if (multiple) {
      // Ticking keeps the list open so several can be picked in one go
      if (row.kind === "clear") onChange([]);
      else onChange(picked.includes(row.value) ? picked.filter((v) => v !== row.value) : [...picked, row.value]);
      return;
    }
    onChange(row.value);
    close();
  };

  // Focus the search box on open; close on a click outside
  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) close(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep the highlighted row inside the visible part of the list
  useEffect(() => {
    if (!open) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open, rows.length]);

  const onButtonKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openList();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openList(e.key);
    }
  };

  const onInputKeyDown = (e) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => (i + 1) % rows.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => (i - 1 + rows.length) % rows.length);
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(rows.length - 1);
        break;
      case "Enter":
        e.preventDefault(); // don't submit the surrounding form
        choose(rows[active]);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation(); // close this list, not the drawer behind it
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
    }
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKeyDown}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className={`${inputCls} flex w-full items-center justify-between gap-2 text-left disabled:opacity-60`}
      >
        <span className={`truncate ${selected ? "" : "text-slate-400"}`}>{selected ? selected.label : placeholder}</span>
        <FiChevronDown className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="relative border-b border-slate-100">
            <FiSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKeyDown}
              placeholder={searchPlaceholder}
              aria-controls={listId}
              aria-activedescendant={`${listId}-${active}`}
              className="w-full bg-transparent py-2.5 pl-9 pr-3 text-sm outline-none"
            />
          </div>
          <ul id={listId} ref={listRef} role="listbox" aria-multiselectable={multiple || undefined} className="max-h-56 overflow-y-auto py-1">
            {rows.every((r) => r.kind !== "option") && (
              <li className="px-3 py-2 text-xs text-slate-400" aria-hidden="true">{emptyText}</li>
            )}
            {rows.map((row, i) => {
              const isActive = i === active;
              const isSelected = multiple
                ? row.kind === "option" ? picked.includes(row.value) : row.kind === "clear" && picked.length === 0
                : row.kind !== "create" && row.value === value && (row.kind === "option" || !value);
              return (
                <li
                  key={row.kind === "option" ? row.value : row.key || row.kind}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(row)}
                  className={`group flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm ${
                    isActive ? "bg-blue-50" : ""
                  } ${row.kind === "create" ? "border-t border-slate-100 font-semibold text-[#3F8CFF]" : "text-slate-700"} ${
                    row.kind === "clear" ? "text-slate-400" : ""
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {row.kind === "create" && <FiPlus className="shrink-0" />}
                    <span className="truncate">{row.label}</span>
                    {row.hint && <span className="truncate text-xs text-slate-400">{row.hint}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {isSelected && row.kind === "option" && <FiCheck className="text-[#3F8CFF]" />}
                    {onRemove && row.kind === "option" && row.removable !== false && (
                      <button
                        type="button"
                        tabIndex={-1}
                        title={removeLabel}
                        aria-label={`${removeLabel} ${row.label}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.stopPropagation();
                          close(false);
                          onRemove(row);
                        }}
                        className={`flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-500 ${
                          isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        <FiX className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SearchableSelect;
