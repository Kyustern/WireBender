// Physical model of the wire and the bending head, and conversion of a
// target path into machine operations (feed + bend), plus a simulation of
// the relaxed (post-springback) wire shape the machine would produce.
import {
  type Path,
  type Vec2,
  add,
  norm,
  primLength,
  primMidPoint,
  primStart,
  primTangentAtEnd,
  primTangentAtStart,
  reversePath,
  rotate,
  rotatePath,
  signedSweep,
  sub,
  tessellate,
  turnAngle,
  v,
} from "./geometry";

export interface WireParams {
  materialLabel: string;
  diameter: number; // mm
  kFactor: number; // neutral axis position, fraction of diameter
  springbackCoeff: number; // overbend coefficient, see materials.ts
}

export interface HeadParams {
  pinDiameter: number; // bending pin diameter, mm
  armLength: number; // distance pivot -> bending pin center, mm
  fixedPins: [Vec2, Vec2]; // top-view positions of the two fixed guide pins, mm
}

export interface BendOp {
  index: number;
  /** Straight wire fed since the previous bend, measured along the wire. */
  feed: number;
  /** Signed target bend angle in degrees (positive = CCW). */
  targetAngle: number;
  /** Angle the machine must actually rotate (includes springback overbend). */
  machineAngle: number;
  /** Marker position on the DXF path (vertex or arc midpoint). */
  marker: Vec2;
  /** DXF radius when the bend comes from an arc prim (undefined for corners). */
  arcRadius?: number;
}

export interface SimResult {
  /** Relaxed executed wire, as a polyline starting at origin heading +X. */
  points: Vec2[];
  ops: BendOp[];
  /** Index range in `points` covered by each executed op (for coloring). */
  opRanges: { start: number; end: number }[];
  /** Total wire length consumed: feeds + bend allowances (neutral axis). */
  totalWireLength: number;
  /** True when the bend limit stopped execution before the path ended. */
  truncated: boolean;
}

/** Inside bend radius = bending pin radius. */
export function pinRadius(head: HeadParams): number {
  return head.pinDiameter / 2;
}

/** Centerline bend radius the machine forms around the pin. */
export function centerlineRadius(wire: WireParams, head: HeadParams): number {
  return pinRadius(head) + wire.diameter / 2;
}

/** Neutral-axis bend radius, used for bend allowance / wire length. */
export function neutralRadius(wire: WireParams, head: HeadParams): number {
  return pinRadius(head) + wire.kFactor * wire.diameter;
}

/**
 * Springback overbend factor: the machine must bend past the target angle so
 * the wire relaxes onto it. Approximated as a linear growth with R/d.
 */
export function overbendFactor(wire: WireParams, head: HeadParams): number {
  const rOverD = centerlineRadius(wire, head) / Math.max(wire.diameter, 1e-9);
  const f = 1 + wire.springbackCoeff * rOverD;
  return Math.min(Math.max(f, 1), 1.5);
}

/** Bend allowance (neutral-axis arc length consumed by a bend). */
export function bendAllowance(angleDeg: number, wire: WireParams, head: HeadParams): number {
  return (Math.abs(angleDeg) * Math.PI * neutralRadius(wire, head)) / 180;
}

const COLLINEAR_EPS = 1e-6; // rad

/** Tangent length consumed on each side of a bend of angle theta at radius rc. */
function tangentLength(angleRad: number, rc: number): number {
  const half = Math.min(Math.abs(angleRad) / 2, (89 * Math.PI) / 180);
  return rc * Math.tan(half);
}

/**
 * Walk a path from the chosen start and emit one bend op per direction change
 * (sharp corner between lines, or an arc). The feed of each bend is the
 * straight wire length between bend tangent points:
 *   feed_i = straightBefore_i - t_{i-1} - t_i   (clamped at 0)
 * so the machine, bending each corner at radius `rc` around the pin, lands its
 * tangent points exactly on the target path.
 */
export function computeBendOps(path: Path, startPrim: number, flip: boolean, rc: number): BendOp[] {
  let p = path;
  if (flip) p = reversePath(p);
  if (p.closed) p = rotatePath(p, startPrim);

  interface Raw {
    angle: number;
    straightBefore: number;
    marker: Vec2;
    arcRadius?: number;
  }
  const raws: Raw[] = [];
  let straight = 0;
  let prevDir: Vec2 | null = null;

  for (const prim of p.prims) {
    if (prim.kind === "line") {
      const dir = norm(sub(prim.b, prim.a));
      if (prevDir && Math.abs(turnAngle(prevDir, dir)) > COLLINEAR_EPS) {
        raws.push({ angle: turnAngle(prevDir, dir), straightBefore: straight, marker: prim.a });
        straight = 0;
      }
      straight += primLength(prim);
      prevDir = dir;
    } else {
      const sweep = signedSweep(prim.a0, prim.a1, prim.ccw);
      if (Math.abs(sweep) > COLLINEAR_EPS) {
        raws.push({ angle: sweep, straightBefore: straight, marker: primMidPoint(prim), arcRadius: prim.r });
        straight = 0;
      }
      prevDir = primTangentAtEnd(prim);
    }
  }
  // closed loop: the wrap-around junction between last and first prim is also a bend
  if (p.closed && prevDir) {
    const first = p.prims[0]!;
    const t = turnAngle(prevDir, primTangentAtStart(first));
    if (Math.abs(t) > COLLINEAR_EPS) raws.push({ angle: t, straightBefore: straight, marker: primStart(first) });
  }

  const n = raws.length;
  const tans = raws.map((r) => tangentLength(r.angle, rc));
  return raws.map((r, i) => {
    const prevT = p.closed ? tans[(i - 1 + n) % n]! : i > 0 ? tans[i - 1]! : 0;
    return {
      index: i,
      feed: Math.max(0, r.straightBefore - prevT - tans[i]!),
      targetAngle: (r.angle * 180) / Math.PI,
      machineAngle: 0, // filled by caller via applyMachineAngles
      marker: r.marker,
      arcRadius: r.arcRadius,
    };
  });
}

export function applyMachineAngles(ops: BendOp[], wire: WireParams, head: HeadParams): BendOp[] {
  const f = overbendFactor(wire, head);
  return ops.map((op) => {
    const m = op.targetAngle * f;
    // a single bend cannot wrap more than a full turn
    const clamped = Math.max(-360, Math.min(360, m));
    return { ...op, machineAngle: clamped };
  });
}

/**
 * Simulate the machine executing the first `maxBends` ops: the wire starts at
 * the origin heading +X; each op feeds straight wire then wraps it around the
 * bending pin at the machine centerline radius. The result is exactly the
 * shape the exported instructions would produce (relaxed, post-springback).
 */
export function simulateWire(
  ops: BendOp[],
  maxBends: number,
  wire: WireParams,
  head: HeadParams,
): SimResult {
  const rc = centerlineRadius(wire, head);
  const pts: Vec2[] = [v(0, 0)];
  let pos = v(0, 0);
  let ang = 0;
  let totalWire = 0;

  const advanceStraight = (length: number) => {
    pos = add(pos, v(Math.cos(ang) * length, Math.sin(ang) * length));
    pts.push(pos);
    totalWire += length;
  };

  const doBend = (angleRad: number) => {
    const dir = v(Math.cos(ang), Math.sin(ang));
    const left = v(-dir.y, dir.x);
    const sign = angleRad >= 0 ? 1 : -1;
    const center = add(pos, scaleSafe(left, sign * rc));
    const start = pos;
    const steps = Math.max(2, Math.ceil(Math.abs(angleRad) / ((5 * Math.PI) / 180)));
    for (let i = 1; i <= steps; i++) {
      const rel = rotate(v(start.x - center.x, start.y - center.y), (angleRad * i) / steps);
      pos = v(center.x + rel.x, center.y + rel.y);
      pts.push(pos);
      ang = ang + angleRad / steps;
    }
    totalWire += bendAllowance((Math.abs(angleRad) * 180) / Math.PI, wire, head);
  };

  const executed = ops.slice(0, Math.max(0, maxBends));
  const opRanges: { start: number; end: number }[] = [];
  for (const op of executed) {
    const start = pts.length - 1;
    advanceStraight(op.feed);
    doBend((op.targetAngle * Math.PI) / 180);
    opRanges.push({ start, end: pts.length - 1 });
  }

  return {
    points: pts,
    ops: executed,
    opRanges,
    totalWireLength: totalWire,
    truncated: ops.length > executed.length,
  };
}

function scaleSafe(a: Vec2, s: number): Vec2 {
  return v(a.x * s, a.y * s);
}

/** Polyline of the full target path (for rendering), from the chosen start. */
export function targetPolyline(path: Path, startPrim: number, flip: boolean): Vec2[] {
  let p = path;
  if (flip) p = reversePath(p);
  if (p.closed) p = rotatePath(p, startPrim);
  const pts: Vec2[] = [];
  for (const prim of p.prims) {
    const t = tessellate(prim);
    for (const pt of t.slice(pts.length ? 1 : 0)) pts.push(pt);
  }
  return pts;
}