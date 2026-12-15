import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiArrowUpRight, FiCheck, FiEdit2, FiEyeOff, FiRotateCcw, FiSquare, FiTrash2, FiType, FiX } from "react-icons/fi";

/**
 * Mark up a screenshot before it is sent: draw, point with arrows, box an
 * area, write a note, or cover private numbers with a solid block. Shapes
 * are kept in image pixels and drawn again on every change, so undo is easy
 * and the saved PNG has the screenshot's full resolution.
 */

const TOOLS = [
  { id: "arrow", label: "Arrow", icon: FiArrowUpRight },
  { id: "box", label: "Box", icon: FiSquare },
  { id: "pen", label: "Draw", icon: FiEdit2 },
  { id: "text", label: "Text", icon: FiType },
  { id: "hide", label: "Hide", icon: FiEyeOff, hint: "Cover salaries, phone numbers or client data" },
];
const COLORS = ["#EF4444", "#F59E0B", "#3F8CFF", "#22C55E", "#111827"];

const drawArrow = (ctx, x1, y1, x2, y2, width) => {
  const head = Math.max(12, width * 4);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * head * 0.6, y2 - Math.sin(angle) * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 7), y2 - head * Math.sin(angle - Math.PI / 7));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 7), y2 - head * Math.sin(angle + Math.PI / 7));
  ctx.closePath();
  ctx.fill();
};

const drawShape = (ctx, s) => {
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (s.tool === "pen") {
    ctx.beginPath();
    s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  } else if (s.tool === "arrow") {
    drawArrow(ctx, s.x1, s.y1, s.x2, s.y2, s.width);
  } else if (s.tool === "box") {
    ctx.strokeRect(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1));
  } else if (s.tool === "hide") {
    ctx.fillStyle = "#1F2937";
    ctx.fillRect(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1));
  } else if (s.tool === "text") {
    ctx.font = `bold ${s.size}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = "top";
    ctx.lineWidth = Math.max(3, s.size / 5);
    ctx.strokeStyle = "#ffffff";
    ctx.strokeText(s.text, s.x, s.y);
    ctx.fillText(s.text, s.x, s.y);
  }
  ctx.restore();
};

const Annotator = ({ src, onDone }) => {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [tool, setTool] = useState("arrow");
  const [color, setColor] = useState(COLORS[0]);
  const [shapes, setShapes] = useState([]);
  const [drawing, setDrawing] = useState(null);
  const [textAt, setTextAt] = useState(null); // { x, y, left, top } while typing
  const [textValue, setTextValue] = useState("");
  const [saving, setSaving] = useState(false);

  // Line width in image pixels, so marks look the same at any zoom
  const unit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return 1;
    return canvas.width / Math.max(1, canvas.getBoundingClientRect().width);
  }, []);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      const canvas = canvasRef.current;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      setReady(true);
    };
    img.src = src;
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!ready || !canvas || !img) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    [...shapes, ...(drawing ? [drawing] : [])].forEach((s) => drawShape(ctx, s));
  }, [ready, shapes, drawing]);

  useEffect(() => {
    const onKey = (e) => {
      if (textAt) return;
      if (e.key === "Escape") onDone(null);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setShapes((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone, textAt]);

  const toImage = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasRef.current.width,
      y: ((e.clientY - rect.top) / rect.height) * canvasRef.current.height,
      left: e.clientX - rect.left,
      top: e.clientY - rect.top,
    };
  };

  const commitText = () => {
    if (textAt && textValue.trim()) {
      setShapes((prev) => [...prev, { tool: "text", color, x: textAt.x, y: textAt.y, text: textValue.trim(), size: Math.round(20 * unit()) }]);
    }
    setTextAt(null);
    setTextValue("");
  };

  const onPointerDown = (e) => {
    if (!ready) return;
    const p = toImage(e);
    if (tool === "text") {
      if (textAt) commitText();
      setTextAt(p);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const width = Math.max(2, Math.round(4 * unit()));
    setDrawing(
      tool === "pen"
        ? { tool, color, width, points: [[p.x, p.y]] }
        : { tool, color, width, x1: p.x, y1: p.y, x2: p.x, y2: p.y }
    );
  };

  const onPointerMove = (e) => {
    if (!drawing) return;
    const p = toImage(e);
    setDrawing((d) => (d.tool === "pen" ? { ...d, points: [...d.points, [p.x, p.y]] } : { ...d, x2: p.x, y2: p.y }));
  };

  const onPointerUp = () => {
    if (!drawing) return;
    const tiny = drawing.tool !== "pen" && Math.hypot(drawing.x2 - drawing.x1, drawing.y2 - drawing.y1) < 6 * unit();
    if (!tiny) setShapes((prev) => [...prev, drawing]);
    setDrawing(null);
  };

  const save = () => {
    const finalShapes = [...shapes];
    // Text still being typed counts too
    if (textAt && textValue.trim()) {
      finalShapes.push({ tool: "text", color, x: textAt.x, y: textAt.y, text: textValue.trim(), size: Math.round(20 * unit()) });
    }
    if (!finalShapes.length) {
      onDone(null);
      return;
    }
    setSaving(true);
    const img = imageRef.current;
    const out = document.createElement("canvas");
    out.width = img.naturalWidth;
    out.height = img.naturalHeight;
    const ctx = out.getContext("2d");
    ctx.drawImage(img, 0, 0);
    finalShapes.forEach((s) => drawShape(ctx, s));
    out.toBlob((blob) => onDone(blob), "image/png");
  };

  return createPortal(
    <div data-support-ignore className="fixed inset-0 z-[10040] flex flex-col bg-slate-900/90 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 bg-white border-b border-slate-200">
        <p className="text-sm font-bold text-slate-800 mr-2 hidden sm:block">Mark up the screenshot</p>
        <div className="flex items-center gap-1 rounded-xl bg-slate-50 p-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.hint || t.label}
              onClick={() => setTool(t.id)}
              className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                tool === t.id ? "bg-[#3F8CFF] text-white" : "text-slate-600 hover:bg-white"
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 px-1">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`h-6 w-6 rounded-full border-2 ${color === c ? "border-slate-800 ring-2 ring-blue-300" : "border-white"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShapes((prev) => prev.slice(0, -1))}
          disabled={!shapes.length}
          className="h-8 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5"
        >
          <FiRotateCcw className="w-3.5 h-3.5" /> Undo
        </button>
        <button
          type="button"
          onClick={() => setShapes([])}
          disabled={!shapes.length}
          className="h-8 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5"
        >
          <FiTrash2 className="w-3.5 h-3.5" /> Clear
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => onDone(null)}
          className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-50 flex items-center gap-1.5"
        >
          <FiX className="w-4 h-4" /> Skip
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-9 px-3.5 rounded-xl bg-[#3F8CFF] text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-50 flex items-center gap-1.5"
        >
          <FiCheck className="w-4 h-4" /> {saving ? "Saving…" : "Done"}
        </button>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center p-3 md:p-6">
        <div className="relative inline-block">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={`block max-w-full max-h-[calc(100vh-110px)] rounded-lg shadow-2xl bg-white touch-none ${
              tool === "text" ? "cursor-text" : "cursor-crosshair"
            }`}
          />
          {textAt && (
            <input
              autoFocus
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitText();
                if (e.key === "Escape") {
                  setTextAt(null);
                  setTextValue("");
                }
              }}
              onBlur={commitText}
              placeholder="Type, then Enter"
              style={{ left: textAt.left, top: textAt.top, color }}
              className="absolute min-w-[160px] rounded-md border border-blue-300 bg-white/95 px-2 py-1 text-sm font-bold outline-none shadow"
            />
          )}
          {!ready && <p className="text-white text-sm p-10">Loading the screenshot…</p>}
        </div>
      </div>
      <p className="text-center text-[11px] text-slate-300 pb-2">
        Tip: use <b>Hide</b> to cover salaries, phone numbers or client details before you send it.
      </p>
    </div>,
    document.body
  );
};

export default Annotator;
