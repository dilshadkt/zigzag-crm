import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { FiAtSign, FiBold, FiItalic, FiLink, FiList } from "react-icons/fi";
import { isBlankHtml } from "../support/components/RichText";
import { personName } from "./utils";

// The same list the server keeps (services/taskComments/rules.js)
const ALLOWED_TAGS = ["p", "div", "br", "b", "strong", "i", "em", "u", "s", "strike", "ul", "ol", "li", "blockquote", "pre", "code", "a", "span"];

/** Cleans editor or saved HTML; mentions keep only their user id. */
export const cleanCommentHtml = (html) => {
  const out = DOMPurify.sanitize(html || "", {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ["href", "target", "rel", "data-mention"],
    ALLOW_DATA_ATTR: false,
  });
  return out;
};

/** Tidies HTML copied from Docs, Word or a web page. Mentions are not kept. */
const fromClipboard = (html) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll('b[id^="docs-internal-guid"]').forEach((el) => el.replaceWith(...el.childNodes));
  doc.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((el) => {
    const next = doc.createElement("b");
    next.append(...el.childNodes);
    const line = doc.createElement("div");
    line.append(next);
    el.replaceWith(line);
  });
  doc.querySelectorAll("tr").forEach((row) => {
    const line = doc.createElement("div");
    line.textContent = [...row.children].map((cell) => cell.textContent.trim()).join(" | ");
    row.replaceWith(line);
  });
  doc.querySelectorAll("[data-mention]").forEach((el) => el.removeAttribute("data-mention"));
  return cleanCommentHtml(doc.body.innerHTML);
};

const TOUCH = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

const MENTION_AT_CARET = /(?:^|[\s\u00a0(])@([^\s\u00a0@]{0,30})$/;

/** The "@query" just before the cursor, with where it starts, or null. */
const mentionAtCaret = (root) => {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.isCollapsed) return null;
  const node = selection.anchorNode;
  if (!node || node.nodeType !== Node.TEXT_NODE || !root.contains(node)) return null;
  const before = node.textContent.slice(0, selection.anchorOffset);
  const match = before.match(MENTION_AT_CARET);
  if (!match) return null;
  return { node, query: match[1], start: selection.anchorOffset - match[1].length - 1, end: selection.anchorOffset };
};

const ToolButton = ({ title, onClick, icon: Icon, active }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    aria-pressed={active}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`h-7 w-7 flex items-center justify-center rounded-lg transition-colors ${
      active ? "bg-blue-50 text-blue-600" : "text-slate-500 hover:bg-slate-100 hover:text-blue-600"
    }`}
  >
    <Icon className="w-3.5 h-3.5" />
  </button>
);

/**
 * The comment box. Enter sends, Shift+Enter starts a new line, @ picks a
 * teammate. Pictures pasted or dropped go to onFiles. Read it with
 * ref.getHtml(); ref.clear() empties it.
 */
const CommentEditor = forwardRef(function CommentEditor(
  { initialHtml = "", placeholder, people = [], onSubmit, onFiles, onTyping, onEmptyChange, autoFocus, actions, minHeight = 44 },
  ref
) {
  const box = useRef(null);
  const [empty, setEmpty] = useState(isBlankHtml(initialHtml));
  const [mention, setMention] = useState(null); // { query, node, start, end }
  const [highlight, setHighlight] = useState(0);
  const [marks, setMarks] = useState({});

  useEffect(() => {
    if (box.current) {
      box.current.innerHTML = cleanCommentHtml(initialHtml);
      // Saved mentions come back as chips that are removed in one go
      box.current.querySelectorAll("[data-mention]").forEach((el) => el.setAttribute("contenteditable", "false"));
    }
    if (autoFocus) placeCaretAtEnd(box.current);
    // Only the first value: the box is not controlled while typing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => onEmptyChange?.(empty), [empty, onEmptyChange]);

  useImperativeHandle(ref, () => ({
    getHtml: () => {
      const html = cleanCommentHtml(box.current?.innerHTML || "");
      return isBlankHtml(html) ? "" : html;
    },
    clear: () => {
      if (box.current) box.current.innerHTML = "";
      setEmpty(true);
      setMention(null);
    },
    focus: () => placeCaretAtEnd(box.current),
  }));

  const matches = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return people
      .filter((p) => {
        const name = personName(p).toLowerCase();
        return !q || name.includes(q) || name.split(" ").some((part) => part.startsWith(q));
      })
      .slice(0, 8);
  }, [mention, people]);

  const refreshMarks = useCallback(() => {
    const selection = window.getSelection();
    if (!box.current || !selection?.anchorNode || !box.current.contains(selection.anchorNode)) return;
    setMarks({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      insertUnorderedList: document.queryCommandState("insertUnorderedList"),
    });
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshMarks);
    return () => document.removeEventListener("selectionchange", refreshMarks);
  }, [refreshMarks]);

  const afterInput = () => {
    setEmpty(isBlankHtml(box.current?.innerHTML || ""));
    const found = box.current ? mentionAtCaret(box.current) : null;
    setMention(found);
    setHighlight(0);
    onTyping?.();
  };

  const run = (command, argument = null) => {
    box.current.focus();
    document.execCommand(command, false, argument);
    afterInput();
    refreshMarks();
  };

  const pick = (person) => {
    const current = mention;
    if (!current || !box.current) return;
    const range = document.createRange();
    range.setStart(current.node, Math.max(0, current.start));
    range.setEnd(current.node, Math.min(current.node.textContent.length, current.end));
    range.deleteContents();
    const chip = document.createElement("span");
    chip.setAttribute("data-mention", String(person._id));
    chip.setAttribute("contenteditable", "false");
    chip.textContent = `@${personName(person)}`;
    const space = document.createTextNode("\u00a0");
    range.insertNode(space);
    range.insertNode(chip);
    const selection = window.getSelection();
    const after = document.createRange();
    after.setStartAfter(space);
    after.collapse(true);
    selection.removeAllRanges();
    selection.addRange(after);
    setMention(null);
    setEmpty(false);
  };

  /** The @ button: types "@" where the cursor is, which opens the list. */
  const startMention = () => {
    box.current.focus();
    const selection = window.getSelection();
    if (!selection?.rangeCount || !box.current.contains(selection.anchorNode)) placeCaretAtEnd(box.current);
    const text = box.current.textContent || "";
    document.execCommand("insertText", false, text && !/\s$/.test(text) ? " @" : "@");
    afterInput();
  };

  const addLink = () => {
    const selection = window.getSelection();
    const inside = selection?.rangeCount && box.current.contains(selection.anchorNode);
    const range = inside ? selection.getRangeAt(0).cloneRange() : null;
    let url = window.prompt("Link address", "https://")?.trim();
    if (!url || url === "https://") return;
    if (!/^(https?:\/\/|mailto:)/i.test(url)) url = `https://${url}`;
    box.current.focus();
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

  const onKeyDown = (e) => {
    if (mention && matches.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setHighlight((h) => (h + step + matches.length) % matches.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(matches[Math.min(highlight, matches.length - 1)]);
        return;
      }
    }
    if (e.key === "Escape" && mention) {
      e.preventDefault();
      e.stopPropagation();
      setMention(null);
      return;
    }
    // Phones have no Shift: there Enter is a new line and the button sends
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !TOUCH) {
      e.preventDefault();
      onSubmit?.();
    }
  };

  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])];
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    if (files.length && !text) {
      e.preventDefault();
      onFiles?.(files, "screenshot");
      return;
    }
    e.preventDefault();
    const formatted = html ? fromClipboard(html) : "";
    if (formatted && !isBlankHtml(formatted)) run("insertHTML", formatted);
    else run("insertText", text);
  };

  const onDrop = (e) => {
    const files = [...(e.dataTransfer?.files || [])];
    if (!files.length || !onFiles) return;
    e.preventDefault();
    onFiles(files);
  };

  return (
    <div className="relative">
      {mention && matches.length > 0 && (
        <div className="absolute bottom-full left-0 right-0 mb-2 z-10 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          <p className="px-2 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Mention a teammate</p>
          {matches.map((person, index) => (
            <button
              key={person._id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(person)}
              onMouseEnter={() => setHighlight(index)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${
                index === highlight ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Avatar person={person} />
              <span className="min-w-0 flex-1 truncate font-medium">{personName(person)}</span>
              {person.position && <span className="truncate text-[11px] text-slate-400 max-w-[40%]">{person.position}</span>}
              {person.onTask && <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 text-[10px] font-semibold text-emerald-600">On task</span>}
            </button>
          ))}
        </div>
      )}
      <div className="rounded-xl border border-slate-200 bg-white focus-within:border-blue-300 focus-within:ring-2 focus-within:ring-blue-100">
        <div className="relative">
          <div
            ref={box}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label={placeholder}
            onInput={afterInput}
            onKeyUp={(e) => ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) && afterInput()}
            onClick={afterInput}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onDrop={onDrop}
            onBlur={() => setTimeout(() => setMention(null), 150)}
            style={{ minHeight }}
            className="task-comment-body select-text max-h-48 overflow-y-auto px-3 py-2.5 text-sm text-slate-800 outline-none"
          />
          {empty && <p className="pointer-events-none absolute left-3 top-2.5 text-sm text-slate-400">{placeholder}</p>}
        </div>
        <div className="flex items-center gap-0.5 border-t border-slate-100 px-1.5 py-1">
          <ToolButton title="Bold" icon={FiBold} active={marks.bold} onClick={() => run("bold")} />
          <ToolButton title="Italic" icon={FiItalic} active={marks.italic} onClick={() => run("italic")} />
          <ToolButton title="Bullet list" icon={FiList} active={marks.insertUnorderedList} onClick={() => run("insertUnorderedList")} />
          <ToolButton title="Link" icon={FiLink} onClick={addLink} />
          <ToolButton title="Mention someone (@)" icon={FiAtSign} onClick={startMention} />
          <div className="ml-auto flex items-center gap-1">{actions}</div>
        </div>
      </div>
    </div>
  );
});

function placeCaretAtEnd(element) {
  if (!element) return;
  element.focus();
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

export const Avatar = ({ person, size = "h-6 w-6", text = "text-[10px]" }) => {
  const [failed, setFailed] = useState(false);
  if (person?.profileImage && !failed) {
    return <img src={person.profileImage} alt="" onError={() => setFailed(true)} className={`${size} shrink-0 rounded-full bg-slate-100 object-cover`} />;
  }
  return (
    <span className={`${size} ${text} flex shrink-0 items-center justify-center rounded-full bg-blue-50 font-bold text-blue-600`}>
      {(person?.firstName || "?").charAt(0).toUpperCase()}
    </span>
  );
};

export default CommentEditor;
