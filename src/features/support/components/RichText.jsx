import React, { useCallback, useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { FiBold, FiCode, FiItalic, FiLink, FiList, FiUnderline } from "react-icons/fi";
import { MdFormatClear, MdFormatListNumbered, MdFormatQuote, MdStrikethroughS, MdTitle } from "react-icons/md";
import "./richText.css";

// The same list the server keeps (controllers/supportController.js)
const ALLOWED_TAGS = ["p", "div", "br", "b", "strong", "i", "em", "u", "s", "strike", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "a"];

const clean = (html) =>
  DOMPurify.sanitize(html || "", { ALLOWED_TAGS, ALLOWED_ATTR: ["href", "target", "rel"] });

/** Tidies HTML copied from Docs, Word or a web page before it is cleaned. */
const fromClipboard = (html) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const rename = (element, tag) => {
    const next = doc.createElement(tag);
    next.append(...element.childNodes);
    element.replaceWith(next);
  };
  // Google Docs wraps everything in a <b> that is not actually bold
  doc.querySelectorAll('b[id^="docs-internal-guid"]').forEach((el) => el.replaceWith(...el.childNodes));
  doc.querySelectorAll("h1, h2").forEach((el) => rename(el, "h3"));
  doc.querySelectorAll("h5, h6").forEach((el) => rename(el, "h4"));
  // Tables become one line per row
  doc.querySelectorAll("tr").forEach((row) => {
    const line = doc.createElement("div");
    line.textContent = [...row.children].map((cell) => cell.textContent.trim()).join(" | ");
    row.replaceWith(line);
  });
  return clean(doc.body.innerHTML);
};

/** True when there is nothing to send: no text, only empty lines or bullets. */
export const isBlankHtml = (html) => {
  if (!html) return true;
  const doc = new DOMParser().parseFromString(html, "text/html");
  return !doc.body.textContent.replace(/\u00a0/g, " ").trim();
};

/** A saved formatted reply. */
export const RichTextView = ({ html, className = "" }) => (
  <div className={`support-rich select-text ${className}`} dangerouslySetInnerHTML={{ __html: clean(html) }} />
);

const BLOCKS = [
  { block: "h3", title: "Heading", icon: MdTitle },
  { block: "blockquote", title: "Quote", icon: MdFormatQuote },
  { block: "pre", title: "Code block", icon: FiCode },
];
const MARKS = [
  { command: "bold", title: "Bold (Ctrl+B)", icon: FiBold },
  { command: "italic", title: "Italic (Ctrl+I)", icon: FiItalic },
  { command: "underline", title: "Underline (Ctrl+U)", icon: FiUnderline },
  { command: "strikeThrough", title: "Strikethrough", icon: MdStrikethroughS },
];
const LISTS = [
  { command: "insertUnorderedList", title: "Bullet list", icon: FiList },
  { command: "insertOrderedList", title: "Numbered list", icon: MdFormatListNumbered },
];

const ToolButton = ({ title, active, onClick, icon: Icon }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    aria-pressed={active}
    // Keeps the selection in the text while the button is pressed
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`h-7 w-7 flex items-center justify-center rounded-lg transition-colors ${
      active ? "bg-blue-50 text-blue-600" : "text-slate-500 hover:bg-white hover:text-blue-600"
    }`}
  >
    <Icon className="w-3.5 h-3.5" />
  </button>
);

const Divider = () => <span className="w-px h-4 bg-slate-200 mx-1" />;

export const RichTextEditor = ({ value, onChange, onSubmit, placeholder }) => {
  const ref = useRef(null);
  const [active, setActive] = useState({});

  // Only when the value changes from outside (cleared after sending), so the
  // cursor does not jump while typing
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value;
    if (!value) setActive({});
  }, [value]);

  const emit = () => {
    const html = ref.current?.innerHTML || "";
    onChange(html === "<br>" ? "" : html);
  };

  /** Which buttons are "on" where the cursor is. */
  const refresh = useCallback(() => {
    const selection = window.getSelection();
    if (!ref.current || !selection?.anchorNode || !ref.current.contains(selection.anchorNode)) return;
    const next = {};
    [...MARKS, ...LISTS].forEach(({ command }) => {
      next[command] = document.queryCommandState(command);
    });
    next.block = String(document.queryCommandValue("formatBlock") || "").toLowerCase();
    setActive(next);
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refresh);
    return () => document.removeEventListener("selectionchange", refresh);
  }, [refresh]);

  const run = (command, argument = null) => {
    ref.current.focus();
    document.execCommand(command, false, argument);
    emit();
    refresh();
  };

  const toggleBlock = (block) => run("formatBlock", active.block === block ? "div" : block);

  const addLink = () => {
    const selection = window.getSelection();
    const inside = selection?.rangeCount && ref.current.contains(selection.anchorNode);
    const range = inside ? selection.getRangeAt(0).cloneRange() : null;
    let url = window.prompt("Link address", "https://")?.trim();
    if (!url || url === "https://") return;
    if (!/^(https?:\/\/|mailto:)/i.test(url)) url = `https://${url}`;
    ref.current.focus();
    if (range) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    if (window.getSelection()?.toString()) run("createLink", url);
    else {
      const link = document.createElement("a");
      link.href = url;
      link.textContent = url;
      run("insertHTML", `${link.outerHTML}&nbsp;`);
    }
  };

  const onPaste = (e) => {
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    // A picture on its own is left for the reply box to attach
    if (!html && !text) return;
    if (!text && e.clipboardData.files.length) return;
    e.preventDefault();
    e.stopPropagation();
    const formatted = html && active.block !== "pre" ? fromClipboard(html) : "";
    if (formatted && !isBlankHtml(formatted)) run("insertHTML", formatted);
    else run("insertText", text);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSubmit?.();
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden focus-within:border-blue-300">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 px-1.5 py-1">
        {MARKS.map((m) => (
          <ToolButton key={m.command} {...m} active={active[m.command]} onClick={() => run(m.command)} />
        ))}
        <Divider />
        {LISTS.map((l) => (
          <ToolButton key={l.command} {...l} active={active[l.command]} onClick={() => run(l.command)} />
        ))}
        <Divider />
        {BLOCKS.map((b) => (
          <ToolButton key={b.block} {...b} active={active.block === b.block} onClick={() => toggleBlock(b.block)} />
        ))}
        <ToolButton title="Link" icon={FiLink} onClick={addLink} />
        <Divider />
        <ToolButton
          title="Clear formatting"
          icon={MdFormatClear}
          onClick={() => {
            run("removeFormat");
            run("unlink");
            run("formatBlock", "div");
          }}
        />
      </div>
      <div className="relative">
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={placeholder}
          onInput={emit}
          onPaste={onPaste}
          onKeyDown={onKeyDown}
          className="support-rich select-text min-h-[96px] max-h-[360px] overflow-y-auto resize-y p-2.5 text-sm text-slate-800 outline-none focus:bg-white"
        />
        {!value && (
          <p className="pointer-events-none absolute left-2.5 top-2.5 text-sm text-slate-400">{placeholder}</p>
        )}
      </div>
    </div>
  );
};
