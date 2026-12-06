import { useMemo, useRef } from "react";
import { useMachine } from "../contexts/AppContext";
import type { Vec2 } from "../lib/geometry";

// Top view of the bending head: wire feeds along +X (horizontal centerline),
// two fixed guide pins (draggable), a pivot at the origin and the bending pin
// mounted at the end of the arm (dragging it changes the arm length).
export function HeadEditor() {
  const { head, setHead, setFixedPin } = useMachine();
  const svgRef = useRef<SVGSVGElement>(null);

  const W = 260;
  const H = 170;
  const cx = W / 2;
  const cy = H / 2;

  const scale = useMemo(() => {
    const reach = Math.max(
      head.armLength + head.pinDiameter,
      Math.hypot(head.fixedPins[0].x, head.fixedPins[0].y),
      Math.hypot(head.fixedPins[1].x, head.fixedPins[1].y),
      30,
    );
    return (Math.min(W, H) / 2 - 14) / reach;
  }, [head]);

  const toScreen = (p: Vec2) => ({ x: cx + p.x * scale, y: cy - p.y * scale });
  const toWorld = (sx: number, sy: number): Vec2 => ({ x: (sx - cx) / scale, y: (cy - sy) / scale });

  const drag = useRef<null | { kind: "pin0" | "pin1" | "arm" }>(null);

  const onDown = (kind: "pin0" | "pin1" | "arm") => (e: React.PointerEvent) => {
    e.stopPropagation();
    drag.current = { kind };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const rect = svgRef.current!.getBoundingClientRect();
    const w = toWorld(e.clientX - rect.left, e.clientY - rect.top);
    if (drag.current.kind === "pin0") setFixedPin(0, w);
    else if (drag.current.kind === "pin1") setFixedPin(1, w);
    else setHead({ armLength: Math.max(5, Math.hypot(w.x, w.y)) });
  };

  const onUp = () => {
    drag.current = null;
  };

  const pinPos = toScreen({ x: head.armLength, y: 0 });
  const pinR = Math.max((head.pinDiameter / 2) * scale, 2);
  const fixedR = Math.max(4 * scale, 2.5);

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full bg-[#1a1a1a] rounded border border-neutral-700 touch-none"
        onPointerMove={onMove}
        onPointerUp={onUp}
      >
        {/* feed axis */}
        <line x1={8} y1={cy} x2={W - 8} y2={cy} stroke="#555" strokeWidth={1} strokeDasharray="5 4" />
        <text x={W - 10} y={cy - 5} fill="#777" fontSize={9} textAnchor="end">wire feed (+X)</text>

        {/* arm */}
        <line x1={cx} y1={cy} x2={pinPos.x} y2={pinPos.y} stroke="#8ab4f8" strokeWidth={3} strokeLinecap="round" />

        {/* pivot */}
        <circle cx={cx} cy={cy} r={4} fill="#242424" stroke="#8ab4f8" strokeWidth={1.5} />

        {/* bending pin at arm end */}
        <circle
          cx={pinPos.x}
          cy={pinPos.y}
          r={pinR}
          fill="#f28b8255"
          stroke="#f28b82"
          strokeWidth={1.5}
          className="cursor-grab"
          onPointerDown={onDown("arm")}
        />

        {/* fixed pins */}
        {[0, 1].map((i) => {
          const s = toScreen(head.fixedPins[i as 0 | 1]);
          return (
            <circle
              key={i}
              cx={s.x}
              cy={s.y}
              r={fixedR}
              fill="#81c99555"
              stroke="#81c995"
              strokeWidth={1.5}
              className="cursor-grab"
              onPointerDown={onDown(i === 0 ? "pin0" : "pin1")}
            />
          );
        })}
      </svg>

      <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
        <label className="flex flex-col gap-1">
          <span className="text-neutral-400">Bending pin Ø (mm)</span>
          <input
            type="number"
            min={1}
            step={0.5}
            value={head.pinDiameter}
            onChange={(e) => setHead({ pinDiameter: Number(e.target.value) })}
            className="bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-neutral-400">Arm length (mm)</span>
          <input
            type="number"
            min={5}
            step={1}
            value={Math.round(head.armLength * 10) / 10}
            onChange={(e) => setHead({ armLength: Number(e.target.value) })}
            className="bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1"
          />
        </label>
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-2">
            <label className="flex-1 flex flex-col gap-1">
              <span className="text-neutral-400">Fixed pin {i + 1} X</span>
              <input
                type="number"
                step={0.5}
                value={Math.round(head.fixedPins[i as 0 | 1].x * 10) / 10}
                onChange={(e) => setFixedPin(i as 0 | 1, { x: Number(e.target.value), y: head.fixedPins[i as 0 | 1].y })}
                className="bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1 w-full"
              />
            </label>
            <label className="flex-1 flex flex-col gap-1">
              <span className="text-neutral-400">Y</span>
              <input
                type="number"
                step={0.5}
                value={Math.round(head.fixedPins[i as 0 | 1].y * 10) / 10}
                onChange={(e) => setFixedPin(i as 0 | 1, { x: head.fixedPins[i as 0 | 1].x, y: Number(e.target.value) })}
                className="bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1 w-full"
              />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
