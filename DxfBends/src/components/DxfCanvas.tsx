import { useCallback, useMemo, useRef, useState } from "react";
import { useDxf, useMachine } from "../contexts/AppContext";
import { useOperation } from "../hooks/useOperation";
import { pathBBox, primStart, primEnd, primTangentAtStart, dist, type Path, type Vec2, angleOf, rotate, add } from "../lib/geometry";
import { centerlineRadius } from "../lib/bending";

// SVG y grows downward, DXF y grows upward: flip y when drawing.
const sy = (y: number) => -y;
const pt = (p: Vec2) => `${p.x},${sy(p.y)}`;

/** Blue (small angle) -> red (max angle). */
function heatColor(angleDeg: number, maxAng: number): string {
  const t = maxAng > 0 ? Math.min(1, Math.abs(angleDeg) / maxAng) : 0;
  return `hsl(${240 - 240 * t} 85% 55%)`;
}

export function DxfCanvas() {
  const { loaded, activePathId, setActivePathId, setStartPrim, pathState } = useDxf();
  const { wire, head } = useMachine();
  const op = useOperation();

  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, w: 100, h: 100 });
  const [viewReady, setViewReady] = useState(false);
  const [heatMode, setHeatMode] = useState<"target" | "machine">("target");
  const drag = useRef<null | { x: number; y: number; vx: number; vy: number }>(null);

  const bbox = useMemo(() => (loaded ? pathBBox(loaded.rawPaths) : null), [loaded]);

  const fitToView = useCallback(() => {
    if (!bbox || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const w = Math.max(bbox.max.x - bbox.min.x, 1e-6);
    const h = Math.max(bbox.max.y - bbox.min.y, 1e-6);
    const pad = 0.08;
    const scale = Math.min(rect.width / w, rect.height / h) * (1 - pad);
    const vw = rect.width / scale;
    const vh = rect.height / scale;
    setView({
      x: bbox.min.x - (vw - w) / 2,
      y: -bbox.max.y - (vh - h) / 2,
      w: vw,
      h: vh,
    });
    setViewReady(true);
  }, [bbox]);

  if (bbox && !viewReady) fitToView();

  const toWorld = useCallback((clientX: number, clientY: number): Vec2 => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: view.x + ((clientX - rect.left) / rect.width) * view.w,
      y: -(view.y + ((clientY - rect.top) / rect.height) * view.h),
    };
  }, [view]);

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = svgRef.current!.getBoundingClientRect();
    const mx = view.x + ((e.clientX - rect.left) / rect.width) * view.w;
    const my = view.y + ((e.clientY - rect.top) / rect.height) * view.h;
    const k = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const w = Math.min(Math.max(view.w * k, 1e-3), 1e7);
    const h = Math.min(Math.max(view.h * k, 1e-3), 1e7);
    setView({ x: mx - ((e.clientX - rect.left) / rect.width) * w, y: my - ((e.clientY - rect.top) / rect.height) * h, w, h });
  }, [view]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }, [view]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drag.current) return;
    const rect = svgRef.current!.getBoundingClientRect();
    setView({
      ...view,
      x: drag.current.vx - ((e.clientX - drag.current.x) / rect.width) * view.w,
      y: drag.current.vy - ((e.clientY - drag.current.y) / rect.height) * view.h,
    });
  }, [view]);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    const wasDrag = drag.current;
    drag.current = null;
    if (!wasDrag || !loaded || !op) return;
    const moved = Math.hypot(e.clientX - wasDrag.x, e.clientY - wasDrag.y);
    if (moved > 5) return; // it was a pan, not a click
    // click: pick nearest prim of the active (resolution-smoothed) path as the bend start point
    const wpt = toWorld(e.clientX, e.clientY);
    const path = op?.path;
    if (!path) return;
    let best = 0;
    let bestD = Infinity;
    path.prims.forEach((prim, i) => {
      const d = Math.min(dist(wpt, primStart(prim)), dist(wpt, primEnd(prim)));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    const threshold = view.w / 40;
    if (bestD <= threshold) setStartPrim(activePathId!, best);
  }, [loaded, op, activePathId, toWorld, view, setStartPrim]);

  // simulated wire overlaid on the DXF: align sim origin to the path start
  const overlay = useMemo(() => {
    if (!op || !loaded) return null;
    const st = pathState(op.pathId);
    let prims = op.path.prims;
    if (st.flip) prims = [...prims].reverse();
    if (op.path.closed) {
      const n = prims.length;
      const s = ((Math.min(st.startPrim, n - 1) % n) + n) % n;
      prims = [...prims.slice(s), ...prims.slice(0, s)];
    }
    const first = prims[0]!;
    const start = primStart(first);
    const a = angleOf(primTangentAtStart(first));
    const pts = op.sim.points.map((p) => add(start, rotate(p, a)));
    const markers = op.sim.ops.map((o) => o.marker);
    const ranges = op.sim.opRanges;
    const pinR = centerlineRadius(wire, head);
    return { pts, markers, ranges, pinR };
  }, [op, loaded, pathState, wire, head]);

  const heatMax = useMemo(() => {
    if (!op) return 1;
    const vals = op.sim.ops.map((o) => Math.abs(heatMode === "target" ? o.targetAngle : o.machineAngle));
    return Math.max(1e-9, ...vals);
  }, [op, heatMode]);
  const heatOf = (o: { targetAngle: number; machineAngle: number }) =>
    heatColor(heatMode === "target" ? o.targetAngle : o.machineAngle, heatMax);

  if (!loaded) {
    return (
      <div className="flex-1 flex items-center justify-center text-neutral-500 text-sm p-8 text-center">
        Load a .dxf file (or the bundled sample) to preview the toolpath here.
      </div>
    );
  }

  return (
    <div className="flex-1 relative min-w-0 h-full">
    <svg
      ref={svgRef}
      className="w-full h-full bg-[#1a1a1a] cursor-crosshair touch-none"
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      preserveAspectRatio="xMidYMid meet"
    >
      {/* grid */}
      {(() => {
        const step = niceStep(view.w / 8);
        const lines: React.ReactNode[] = [];
        for (let gx = Math.ceil(view.x / step) * step; gx < view.x + view.w; gx += step) {
          lines.push(<line key={`vx${gx}`} x1={gx} y1={view.y} x2={gx} y2={view.y + view.h} stroke="#2c2c2c" strokeWidth={view.w / 500} />);
        }
        for (let gy = Math.ceil(view.y / step) * step; gy < view.y + view.h; gy += step) {
          lines.push(<line key={`hy${gy}`} x1={view.x} y1={gy} x2={view.x + view.w} y2={gy} stroke="#2c2c2c" strokeWidth={view.w / 500} />);
        }
        return lines;
      })()}

      {/* DXF toolpaths */}
      {loaded.polylines.map((poly, i) => {
        const path = loaded.rawPaths[i]!;
        return (
          <polyline
            key={path.id}
            points={poly.map(pt).join(" ")}
            fill="none"
            stroke={path.id === activePathId ? "#8ab4f8" : "#666"}
            strokeWidth={view.w / 250}
            strokeLinejoin="round"
            strokeLinecap="round"
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              setActivePathId(path.id);
            }}
          />
        );
      })}

      {/* simulated bends overlay, colored per bend by angle (heatmap) */}
      {overlay &&
        overlay.ranges.map((r, i) => {
          const seg = overlay.pts.slice(r.start, r.end + 1);
          if (seg.length < 2) return null;
          const color = op ? heatOf(op.sim.ops[i]!) : "#f28b82";
          return (
            <polyline
              key={i}
              points={seg.map(pt).join(" ")}
              fill="none"
              stroke={color}
              strokeWidth={view.w / 200}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        })}

      {/* bend markers with op numbers, heat-colored (thinned out when many bends) */}
      {(() => {
        const shown = overlay?.markers.slice(0, op?.effectiveBendCount ?? 0) ?? [];
        const stride = Math.max(1, Math.ceil(shown.length / 30));
        return shown.map((m, i) => {
          if (i % stride !== 0) return null;
          const color = op ? heatOf(op.sim.ops[i]!) : "#f28b82";
          return (
            <g key={i}>
              <circle cx={m.x} cy={sy(m.y)} r={view.w / 80} fill={color} stroke="#242424" strokeWidth={view.w / 400} />
              <text
                x={m.x}
                y={sy(m.y)}
                fill="#fff"
                fontSize={view.w / 55}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {i + 1}
              </text>
            </g>
          );
        });
      })()}

      {/* start point marker */}
      {op && <StartMarker path={op.path} size={view.w / 80} />}
    </svg>

      {/* heatmap control */}
      {op && (
        <div className="absolute top-2 right-2 flex items-center gap-2 bg-[#242424]/90 border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-300">
          <span>angle:</span>
          {(["target", "machine"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setHeatMode(m)}
              className={`px-1.5 py-0.5 rounded border ${heatMode === m ? "border-[#8ab4f8] text-[#8ab4f8]" : "border-neutral-600"}`}
            >
              {m === "target" ? "target°" : "machine°"}
            </button>
          ))}
          <span
            className="inline-block w-16 h-2.5 rounded-sm"
            style={{ background: "linear-gradient(to right, hsl(240 85% 55%), hsl(0 85% 55%))" }}
            title={`0° to ${heatMax.toFixed(0)}°`}
          />
          <span className="text-neutral-500">0–{heatMax.toFixed(0)}°</span>
        </div>
      )}
    </div>
  );
}

function StartMarker({ path, size }: { path: Path; size: number }) {
  const { pathState } = useDxf();
  const st = pathState(path.id);
  const n = path.prims.length;
  const s = path.prims[((Math.min(st.startPrim, n - 1) % n) + n) % n]!;
  const p = primStart(s);
  const w = size / 30;
  return (
    <g>
      <circle cx={p.x} cy={sy(p.y)} r={size} fill="none" stroke="#81c995" strokeWidth={w * 2} />
      <line x1={p.x - size * 1.5} y1={sy(p.y)} x2={p.x + size * 1.5} y2={sy(p.y)} stroke="#81c995" strokeWidth={w * 2} />
      <line x1={p.x} y1={sy(p.y) - size * 1.5} x2={p.x} y2={sy(p.y) + size * 1.5} stroke="#81c995" strokeWidth={w * 2} />
    </g>
  );
}

function niceStep(raw: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  if (n < 1.5) return pow;
  if (n < 3.5) return 2 * pow;
  if (n < 7.5) return 5 * pow;
  return 10 * pow;
}
