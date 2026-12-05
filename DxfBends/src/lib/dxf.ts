// DXF loading: parse with dxf-parser, convert supported entities to Prims,
// then chain them into single-direction paths.
import DxfParser from "dxf-parser";
import {
  type Path,
  type Prim,
  type Vec2,
  chainPrims,
  smoothPath,
  tessellate,
  v,
} from "./geometry";

interface DxfEntity {
  type: string;
  [key: string]: unknown;
}

function bulgeToArc(a: Vec2, b: Vec2, bulge: number): Prim | null {
  if (Math.abs(bulge) < 1e-12) return { kind: "line", a, b };
  const included = 4 * Math.atan(bulge); // signed sweep
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  const r = Math.abs(chord / (2 * Math.sin(included / 2)));
  // center lies perpendicular to the chord at its midpoint
  const mid = v((a.x + b.x) / 2, (a.y + b.y) / 2);
  const dir = v((b.x - a.x) / chord, (b.y - a.y) / chord);
  const h = Math.sqrt(Math.max(r * r - (chord / 2) * (chord / 2), 0));
  // sign: positive bulge (CCW) puts center to the left of a->b
  const sign = bulge > 0 ? 1 : -1;
  const c = v(mid.x - sign * dir.y * h, mid.y + sign * dir.x * h);
  const a0 = Math.atan2(a.y - c.y, a.x - c.x);
  const a1 = Math.atan2(b.y - c.y, b.x - c.x);
  return { kind: "arc", c, r, a0, a1, ccw: bulge > 0 };
}

/** De Boor evaluation of a (possibly rational) B-spline. */
function nurbsPoint(
  degree: number,
  control: { p: Vec2; w: number }[],
  knots: number[],
  u: number,
): Vec2 {
  const n = control.length - 1;
  const k = (i: number) => knots[i]!;
  const c = (i: number) => control[i]!;
  // find span
  let span = degree;
  if (u >= k(n + 1)) span = n;
  else {
    while (span < n && u >= k(span + 1)) span++;
  }
  const d: { p: Vec2; w: number }[] = [];
  for (let j = 0; j <= degree; j++) d.push(c(span - degree + j));
  for (let r = 1; r <= degree; r++) {
    for (let j = degree; j >= r; j--) {
      const i = span - degree + j;
      const denom = k(i + degree - r + 1) - k(i);
      const alpha = denom > 0 ? (u - k(i)) / denom : 0;
      const prev = d[j - 1]!;
      const cur = d[j]!;
      const w = prev.w + alpha * (cur.w - prev.w);
      d[j] = {
        w,
        p: v(
          (prev.p.x * prev.w + alpha * (cur.p.x * cur.w - prev.p.x * prev.w)) / (w || 1e-12),
          (prev.p.y * prev.w + alpha * (cur.p.y * cur.w - prev.p.y * prev.w)) / (w || 1e-12),
        ),
      };
    }
  }
  return d[degree]!.p;
}

function splineToPrims(ent: DxfEntity): Prim[] {
  const degree = (ent.degree as number) ?? 3;
  const rawCtrl = (ent.controlPoints as { x: number; y: number; weight?: number }[] | undefined) ?? [];
  const fitPts = (ent.fitPoints as { x: number; y: number }[] | undefined) ?? [];
  let knots = (ent.knots as number[] | undefined) ?? [];

  if (rawCtrl.length >= degree + 1) {
    const control = rawCtrl.map((cp) => ({ p: v(cp.x, cp.y), w: cp.weight ?? 1 }));
    if (knots.length < control.length + degree + 1) {
      // clamped uniform knot vector
      knots = [];
      const m = control.length + degree + 1;
      for (let i = 0; i < m; i++) {
        if (i <= degree) knots.push(0);
        else if (i >= m - degree - 1) knots.push(1);
        else knots.push((i - degree) / (control.length - degree));
      }
    }
    const u0 = knots[degree]!;
    const u1 = knots[control.length]!;
    const steps = Math.max(16, control.length * 8);
    const pts: Vec2[] = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(nurbsPoint(degree, control, knots, u0 + ((u1 - u0) * i) / steps));
    }
    const prims: Prim[] = [];
    for (let i = 0; i < pts.length - 1; i++) prims.push({ kind: "line", a: pts[i]!, b: pts[i + 1]! });
    return prims;
  }
  // fallback: fit points as a polyline
  const prims: Prim[] = [];
  for (let i = 0; i < fitPts.length - 1; i++) {
    prims.push({ kind: "line", a: v(fitPts[i]!.x, fitPts[i]!.y), b: v(fitPts[i + 1]!.x, fitPts[i + 1]!.y) });
  }
  return prims;
}

function ellipseToPrims(ent: DxfEntity): Prim[] {
  const c = ent.center as Vec2;
  const major = ent.majorAxis as Vec2; // endpoint relative to center
  const ratio = (ent.ratio as number) ?? 1;
  const start = (ent.startParam as number) ?? 0;
  const end = (ent.endParam as number) ?? 2 * Math.PI;
  const a = Math.atan2(major.y, major.x);
  const rx = Math.hypot(major.x, major.y);
  const ry = rx * ratio;
  const steps = 64;
  const prims: Prim[] = [];
  let prev = v(c.x + rx * Math.cos(start) * Math.cos(a) - ry * Math.sin(start) * Math.sin(a),
    c.y + rx * Math.cos(start) * Math.sin(a) + ry * Math.sin(start) * Math.cos(a));
  for (let i = 1; i <= steps; i++) {
    const t = start + ((end - start) * i) / steps;
    const p = v(c.x + rx * Math.cos(t) * Math.cos(a) - ry * Math.sin(t) * Math.sin(a),
      c.y + rx * Math.cos(t) * Math.sin(a) + ry * Math.sin(t) * Math.cos(a));
    prims.push({ kind: "line", a: prev, b: p });
    prev = p;
  }
  return prims;
}

function entityToPrims(ent: DxfEntity): Prim[] {
  switch (ent.type) {
    case "LINE": {
      const s = ent.start as Vec2;
      const e = ent.end as Vec2;
      return [{ kind: "line", a: v(s.x, s.y), b: v(e.x, e.y) }];
    }
    case "ARC": {
      const c = ent.center as Vec2;
      return [
        {
          kind: "arc",
          c: v(c.x, c.y),
          r: ent.radius as number,
          a0: ent.startAngle as number,
          a1: ent.endAngle as number,
          ccw: true, // DXF arcs are always CCW
        },
      ];
    }
    case "CIRCLE": {
      const c = ent.center as Vec2;
      return [{ kind: "arc", c: v(c.x, c.y), r: ent.radius as number, a0: 0, a1: 2 * Math.PI, ccw: true }];
    }
    case "LWPOLYLINE":
    case "POLYLINE": {
      const verts = (ent.vertices as { x: number; y: number; bulge?: number }[]) ?? [];
      const closed = Boolean(ent.closed);
      const prims: Prim[] = [];
      const n = verts.length;
      const count = closed ? n : n - 1;
      for (let i = 0; i < count; i++) {
        const v0 = verts[i]!;
        const v1 = verts[(i + 1) % n]!;
        const p0 = v(v0.x, v0.y);
        const p1 = v(v1.x, v1.y);
        const arc = bulgeToArc(p0, p1, v0.bulge ?? 0);
        if (arc) prims.push(arc);
      }
      return prims;
    }
    case "SPLINE":
      return splineToPrims(ent);
    case "ELLIPSE":
      return ellipseToPrims(ent);
    default:
      return [];
  }
}

export interface LoadedDxf {
  fileName: string;
  /** Raw chained paths — true DXF geometry, used for rendering. */
  rawPaths: Path[];
  /** Arc-approximated paths (default tolerance), used for bend ops. */
  paths: Path[];
  /** Flattened polyline per raw path, for rendering. */
  polylines: Vec2[][];
}

export function parseDxf(text: string, fileName: string): LoadedDxf {
  const parser = new DxfParser();
  const dxf = parser.parseSync(text);
  const entities = (dxf?.entities as unknown as DxfEntity[] | undefined) ?? [];
  const prims: Prim[] = [];
  for (const ent of entities) {
    prims.push(...entityToPrims(ent));
  }
  // chaining tolerance relative to overall size
  let maxDim = 1;
  for (const p of prims) {
    for (const pt of tessellate(p, Math.PI / 18)) {
      maxDim = Math.max(maxDim, Math.abs(pt.x), Math.abs(pt.y));
    }
  }
  const tol = Math.max(1e-6, maxDim * 1e-6);
  const rawPaths = chainPrims(prims, tol);
  // preview polylines come from the raw chained geometry (true DXF shape);
  // `paths` are arc-approximated and used only to derive bend operations
  const paths = rawPaths.map((p) => smoothPath(p, 0.05));
  const polylines = rawPaths.map((path) => {
    const pts: Vec2[] = [];
    for (const p of path.prims) {
      const t = tessellate(p);
      for (const pt of t.slice(pts.length ? 1 : 0)) pts.push(pt);
    }
    return pts;
  });
  return { fileName, rawPaths, paths, polylines };
}
