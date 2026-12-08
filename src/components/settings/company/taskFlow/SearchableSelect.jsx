import React, { useState, useRef, useEffect } from "react";
import { FiUser, FiChevronDown, FiSearch, FiCheck } from "react-icons/fi";
import clsx from "clsx";

const SearchableSelect = ({ options, value, onChange, placeholder, valueKey = "_id", labelKey = "name", subKey, icon, invalid = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const dropdownRef = useRef(null);

  const selectedOption = options?.find((opt) => opt[valueKey] === value);

  const filteredOptions = options?.filter((opt) =>
    opt[labelKey]?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchTerm, isOpen]);

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredOptions[highlightedIndex]) {
        onChange(filteredOptions[highlightedIndex][valueKey]);
        setIsOpen(false);
        setSearchTerm("");
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div className="relative flex-1" ref={dropdownRef} onKeyDown={handleKeyDown}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={clsx(
          "w-full bg-white border rounded-lg px-2 py-1.5 text-[12px] font-bold text-gray-700 outline-none focus:border-blue-400 transition-all text-left flex items-center justify-between hover:border-blue-300",
          invalid ? "border-red-300" : "border-gray-200"
        )}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          {selectedOption ? (
            <div className="w-5 h-5 rounded bg-blue-100 text-blue-600 flex items-center justify-center text-[9px] shrink-0">
              {selectedOption[labelKey]?.charAt(0).toUpperCase()}
            </div>
          ) : (
            <div className="w-5 h-5 rounded bg-gray-50 text-gray-300 flex items-center justify-center shrink-0">
              {icon || <FiUser className="w-3 h-3" />}
            </div>
          )}
          <span className={clsx("truncate pr-1", !selectedOption && "text-gray-400 font-medium")}>
            {selectedOption ? selectedOption[labelKey] : placeholder}
          </span>
        </div>
        <FiChevronDown className={clsx("w-3.5 h-3.5 text-gray-300 transition-transform shrink-0", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="absolute z-[100] mt-1 w-full bg-white border border-gray-100 rounded-xl shadow-2xl shadow-gray-200 overflow-hidden min-w-[200px]">
          <div className="p-2 border-b border-gray-50 bg-gray-50/50">
            <div className="relative">
              <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3 h-3" />
              <input
                autoFocus
                className="w-full bg-white border border-gray-200 rounded-lg py-1.5 pl-8 pr-2 text-[11px] font-medium outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto p-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt, index) => (
                <button
                  key={opt[valueKey] || index}
                  type="button"
                  onClick={() => {
                    onChange(opt[valueKey]);
                    setIsOpen(false);
                    setSearchTerm("");
                  }}
                  className={clsx(
                    "w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] font-bold transition-all text-left mb-0.5 last:mb-0",
                    value === opt[valueKey]
                      ? "bg-blue-50 text-blue-600"
                      : index === highlightedIndex
                      ? "bg-gray-100 text-gray-800"
                      : "text-gray-600 hover:bg-gray-50"
                  )}
                >
                  <div className={clsx(
                    "w-5 h-5 rounded-md flex items-center justify-center text-[9px] shrink-0",
                    value === opt[valueKey] ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-400"
                  )}>
                    {opt[labelKey]?.charAt(0).toUpperCase()}
                  </div>
                  <span className="flex-1 truncate">{opt[labelKey]}</span>
                  {subKey && opt[subKey] && (
                    <span className="text-[10px] font-medium text-gray-400 truncate max-w-[90px]">{opt[subKey]}</span>
                  )}
                  {value === opt[valueKey] && <FiCheck className="w-3 h-3 shrink-0" />}
                </button>
              ))
            ) : (
              <div className="py-4 px-2 text-center text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                No results found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchableSelect;
