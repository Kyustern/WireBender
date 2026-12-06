// 2D geometry primitives and path chaining for wire-bender toolpaths.

export interface Vec2 {
  x: number;
  y: number;
}

export type Prim =
  | { kind: "line"; a: Vec2; b: Vec2 }
  | { kind: "arc"; c: Vec2; r: number; a0: number; a1: number; ccw: boolean };

export interface Path {
  id: string;
  prims: Prim[];
  closed: boolean;
}

export const v = (x: number, y: number): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => v(a.x + b.x, a.y + b.y);
export const sub = (a: Vec2, b: Vec2): Vec2 => v(a.x - b.x, a.y - b.y);
export const scale = (a: Vec2, s: number): Vec2 => v(a.x * s, a.y * s);
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const len = (a: Vec2): number => Math.hypot(a.x, a.y);
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
export const norm = (a: Vec2): Vec2 => {
  const l = len(a) || 1;
  return v(a.x / l, a.y / l);
};
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x);
export const rotate = (a: Vec2, ang: number): Vec2 => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return v(a.x * c - a.y * s, a.x * s + a.y * c);
};
export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

/** Signed turn angle from direction d0 to d1, in (-PI, PI]. Positive = CCW. */
export function turnAngle(d0: Vec2, d1: Vec2): number {
  return Math.atan2(cross(d0, d1), dot(d0, d1));
}

export function primStart(p: Prim): Vec2 {
  return p.kind === "line" ? p.a : v(p.c.x + p.r * Math.cos(p.a0), p.c.y + p.r * Math.sin(p.a0));
}
export function primEnd(p: Prim): Vec2 {
  return p.kind === "line" ? p.b : v(p.c.x + p.r * Math.cos(p.a1), p.c.y + p.r * Math.sin(p.a1));
}

export function reversePrim(p: Prim): Prim {
  if (p.kind === "line") return { kind: "line", a: p.b, b: p.a };
  return { kind: "arc", c: p.c, r: p.r, a0: p.a1, a1: p.a0, ccw: !p.ccw };
}

export function primLength(p: Prim): number {
  if (p.kind === "line") return dist(p.a, p.b);
  return p.r * arcSweep(p.a0, p.a1, p.ccw);
}

/** Positive sweep from a0 to a1 in the given direction. */
export function arcSweep(a0: number, a1: number, ccw: boolean): number {
  let d = a1 - a0;
  if (ccw) {
    while (d <= 0) d += 2 * Math.PI;
  } else {
    while (d >= 0) d -= 2 * Math.PI;
    d = -d;
  }
  return d;
}

/** Signed sweep: positive when CCW. */
export function signedSweep(a0: number, a1: number, ccw: boolean): number {
  return ccw ? arcSweep(a0, a1, true) : -arcSweep(a0, a1, false);
}

export function primTangentAtStart(p: Prim): Vec2 {
  if (p.kind === "line") return norm(sub(p.b, p.a));
  const t = p.ccw ? p.a0 + Math.PI / 2 : p.a0 - Math.PI / 2;
  return v(Math.cos(t), Math.sin(t));
}

export function primTangentAtEnd(p: Prim): Vec2 {
  if (p.kind === "line") return norm(sub(p.b, p.a));
  const t = p.ccw ? p.a1 + Math.PI / 2 : p.a1 - Math.PI / 2;
  return v(Math.cos(t), Math.sin(t));
}

/** Midpoint of the prim (by arc length), used as bend marker position. */
export function primMidPoint(p: Prim): Vec2 {
  if (p.kind === "line") return lerp(p.a, p.b, 0.5);
  const mid = p.ccw
    ? p.a0 + arcSweep(p.a0, p.a1, true) / 2
    : p.a0 - arcSweep(p.a0, p.a1, false) / 2;
  return v(p.c.x + p.r * Math.cos(mid), p.c.y + p.r * Math.sin(mid));
}

const close = (a: Vec2, b: Vec2, tol: number) => dist(a, b) <= tol;

/** Indexed access with the guarantee the index is in range (strict mode helper). */
const at = <T>(arr: T[], i: number): T => arr[i]!;

/**
 * Chain loose primitives into ordered, single-direction paths.
 * Each returned path is traversed strictly from prims[0].start to the last
 * prim's end; closed paths additionally satisfy start ~= end.
 */
export function chainPrims(prims: Prim[], tol: number): Path[] {
  const used = new Array(prims.length).fill(false);
  const paths: Path[] = [];

  const take = (j: number, rev: boolean, atFront: boolean, chain: Prim[]) => {
    used[j] = true;
    const p = rev ? reversePrim(at(prims, j)) : at(prims, j);
    if (atFront) chain.unshift(p);
    else chain.push(p);
  };

  for (let i = 0; i < prims.length; i++) {
    if (used[i]) continue;
    const chain: Prim[] = [];
    take(i, false, false, chain);

    // grow forward
    for (;;) {
      const tail = primEnd(at(chain, chain.length - 1));
      let found = -1;
      let rev = false;
      for (let j = 0; j < prims.length; j++) {
        if (used[j]) continue;
        if (close(primStart(at(prims, j)), tail, tol)) {
          found = j;
          rev = false;
          break;
        }
        if (close(primEnd(at(prims, j)), tail, tol)) {
          found = j;
          rev = true;
          break;
        }
      }
      if (found < 0) break;
      take(found, rev, false, chain);
    }
    // grow backward
    for (;;) {
      const head = primStart(at(chain, 0));
      let found = -1;
      let rev = false;
      for (let j = 0; j < prims.length; j++) {
        if (used[j]) continue;
        if (close(primEnd(at(prims, j)), head, tol)) {
          found = j;
          rev = false;
          break;
        }
        if (close(primStart(at(prims, j)), head, tol)) {
          found = j;
          rev = true;
          break;
        }
      }
      if (found < 0) break;
      take(found, rev, true, chain);
    }

    // a path is a loop when its end meets its start — including a single
    // full-circle arc, whose start and end coincide
    const closed = close(primStart(at(chain, 0)), primEnd(at(chain, chain.length - 1)), tol);
    paths.push({ id: `path-${paths.length}`, prims: chain, closed });
  }
  return paths;
}

/** Circle through three points as an arc prim from a to b passing near m. */
function fitArc3(a: Vec2, m: Vec2, b: Vec2): Extract<Prim, { kind: "arc" }> | null {
  const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const m2 = m.x * m.x + m.y * m.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c = v((a2 * (m.y - b.y) + m2 * (b.y - a.y) + b2 * (a.y - m.y)) / d, (a2 * (b.x - m.x) + m2 * (a.x - b.x) + b2 * (m.x - a.x)) / d);
  const r = dist(c, a);
  const a0 = Math.atan2(a.y - c.y, a.x - c.x);
  const a1 = Math.atan2(b.y - c.y, b.x - c.x);
  const am = Math.atan2(m.y - c.y, m.x - c.x);
  const ccw = arcSweep(a0, am, true) <= arcSweep(a0, a1, true) + 1e-9;
  return { kind: "arc", c, r, a0, a1, ccw };
}

/** Max distance from the fitted circle, sampled along the segments (not just
 *  at vertices — a rectangle's corners are concyclic but its edges are not). */
function arcFitDeviation(arc: Extract<Prim, { kind: "arc" }>, pts: Vec2[], i: number, j: number): number {
  let dev = 0;
  const check = (p: Vec2) => {
    dev = Math.max(dev, Math.abs(dist(p, arc.c) - arc.r));
  };
  for (let k = i; k < j; k++) {
    const a = at(pts, k);
    const b = at(pts, k + 1);
    check(a);
    check(lerp(a, b, 0.25));
    check(lerp(a, b, 0.5));
    check(lerp(a, b, 0.75));
  }
  check(at(pts, j));
  return dev;
}

/**
 * Greedy arc approximation of a polyline point run: from each point, fit the
 * furthest arc whose deviation from every covered point stays within
 * `maxDev`. Sections that fit become one arc (one bend); the rest stay lines.
 */
function fitRun(pts: Vec2[], maxDev: number, closedish: boolean): Prim[] {
  const out: Prim[] = [];
  const n = pts.length;
  let i = 0;
  while (i < n - 1) {
    let bestJ = -1;
    let bestArc: Extract<Prim, { kind: "arc" }> | null = null;
    for (let j = n - 1; j > i + 1; j--) {
      const arc = fitArc3(at(pts, i), at(pts, Math.floor((i + j) / 2)), at(pts, j));
      if (!arc) continue;
      if (arcFitDeviation(arc, pts, i, j) <= maxDev) {
        bestJ = j;
        bestArc = arc;
        break;
      }
    }
    if (bestJ > i + 1 && bestArc) {
      let { a0, a1, ccw } = bestArc;
      let sweep = arcSweep(a0, a1, ccw);
      if (closedish && bestJ === n - 1 && sweep < 1e-3) {
        // the run closes on itself and the fit came out degenerate: it is a
        // full circle; orientation from the signed area of the run
        let area = 0;
        for (let k = 0; k < n - 1; k++) area += cross(at(pts, k), at(pts, k + 1));
        ccw = area > 0;
        a1 = ccw ? a0 + 2 * Math.PI : a0 - 2 * Math.PI;
        sweep = 2 * Math.PI;
      }
      if (sweep > 1e-6 && bestArc.r < 1e7) {
        out.push({ kind: "arc", c: bestArc.c, r: bestArc.r, a0, a1, ccw });
        i = bestJ;
        continue;
      }
    }
    out.push({ kind: "line", a: at(pts, i), b: at(pts, i + 1) });
    i++;
  }
  return out;
}

/**
 * Approximate tessellated curves (spline -> line segments) with arc prims,
 * so a smooth curve becomes one bend when it really is circular within
 * `maxDev` mm, and a genuinely complex spline stays many small bends instead
 * of being forced into a wrong single circle.
 */
export function smoothPath(path: Path, maxDev = 0.05): Path {
  const out: Prim[] = [];
  let run: Vec2[] = [];

  const flush = () => {
    if (run.length === 0) return;
    if (run.length === 2) {
      out.push({ kind: "line", a: at(run, 0), b: at(run, 1) });
    } else {
      const runLen = run.reduce((acc, _, k) => acc + (k > 0 ? dist(at(run, k), at(run, k - 1)) : 0), 0);
      const closedish = dist(at(run, 0), at(run, run.length - 1)) < Math.max(1e-9, runLen * 1e-3);
      out.push(...fitRun(run, maxDev, closedish));
    }
    run = [];
  };

  for (const p of path.prims) {
    if (p.kind === "line") {
      if (run.length === 0) run.push(p.a);
      run.push(p.b);
    } else {
      flush();
      out.push(p);
    }
  }
  flush();
  return { ...path, prims: out };
}

/**
 * Approximate each tessellated curve run with `opsPerRun` bend operations:
 * the run is split into that many chords (straight feeds) by arc length, and
 * a bend is emitted at every chord junction. The machine then produces a
 * rounded polygon that follows the curve — higher = finer piece.
 * (An arc fitted to each chunk instead would collapse to constant curvature,
 * since every machine bend has the same pin radius — e.g. a closed spline
 * would simulate as a perfect circle.)
 */
export function smoothPathByCount(path: Path, opsPerRun: number, multiBendArcs = false): Path {
  const out: Prim[] = [];
  let run: Vec2[] = [];

  const flush = () => {
    if (run.length === 0) return;
    const n = run.length;
    if (n === 2) {
      out.push({ kind: "line", a: at(run, 0), b: at(run, 1) });
      run = [];
      return;
    }
    const cum: number[] = [0];
    for (let k = 1; k < n; k++) cum.push(at(cum, k - 1) + dist(at(run, k - 1), at(run, k)));
    const total = at(cum, n - 1);
    const count = Math.max(1, Math.min(Math.floor(opsPerRun), n - 1));
    // a run that closes on itself fitted as a single op must become a full circle
    const closedish = total > 0 && dist(at(run, 0), at(run, n - 1)) < total * 1e-3;
    if (closedish && count === 1) {
      const arc = fitArc3(at(run, 0), at(run, Math.floor(n / 3)), at(run, Math.floor((2 * n) / 3)));
      if (arc) {
        let area = 0;
        for (let k = 0; k < n - 1; k++) area += cross(at(run, k), at(run, k + 1));
        const a0 = Math.atan2(at(run, 0).y - arc.c.y, at(run, 0).x - arc.c.x);
        out.push({ kind: "arc", c: arc.c, r: arc.r, a0, a1: area > 0 ? a0 + 2 * Math.PI : a0 - 2 * Math.PI, ccw: area > 0 });
        run = [];
        return;
      }
    }
    for (let c = 0; c < count; c++) {
      const s0 = (total * c) / count;
      const s1 = (total * (c + 1)) / count;
      let i0 = cum.findIndex((cv) => cv >= s0);
      if (i0 < 0) i0 = n - 1;
      let i1 = cum.findIndex((cv) => cv >= s1);
      if (i1 < 0) i1 = n - 1;
      if (i1 <= i0) i1 = Math.min(i0 + 1, n - 1);
      // one straight chord per chunk; the bend happens at the next junction
      out.push({ kind: "line", a: at(run, i0), b: at(run, i1) });
    }
    run = [];
  };

  for (const p of path.prims) {
    if (p.kind === "line") {
      if (run.length === 0) run.push(p.a);
      run.push(p.b);
    } else if (multiBendArcs) {
      // decompose the arc into `opsPerRun` chords so it is formed by that many
      // small bends (a rounded polygon inscribed in the arc) instead of one wrap
      const sweep = arcSweep(p.a0, p.a1, p.ccw);
      const n = Math.max(2, Math.floor(opsPerRun));
      for (let i = 0; i < n; i++) {
        const a0 = p.ccw ? p.a0 + (sweep * i) / n : p.a0 - (sweep * i) / n;
        const a1 = p.ccw ? p.a0 + (sweep * (i + 1)) / n : p.a0 - (sweep * (i + 1)) / n;
        const pa = v(p.c.x + p.r * Math.cos(a0), p.c.y + p.r * Math.sin(a0));
        const pb = v(p.c.x + p.r * Math.cos(a1), p.c.y + p.r * Math.sin(a1));
        if (run.length === 0) run.push(pa);
        run.push(pb);
      }
    } else {
      flush();
      out.push(p);
    }
  }
  flush();
  return { ...path, prims: out };
}

export function reversePath(path: Path): Path {
  return { ...path, prims: path.prims.map(reversePrim).reverse() };
}

/** Rotate a closed path so it starts at prim index `start`. */
export function rotatePath(path: Path, start: number): Path {
  const n = path.prims.length;
  const s = ((start % n) + n) % n;
  return { ...path, prims: [...path.prims.slice(s), ...path.prims.slice(0, s)] };
}

/** Tessellate a prim into a polyline with max angular step for arcs. */
export function tessellate(p: Prim, maxStep = (5 * Math.PI) / 180): Vec2[] {
  if (p.kind === "line") return [p.a, p.b];
  const sweep = arcSweep(p.a0, p.a1, p.ccw);
  const steps = Math.max(2, Math.ceil(sweep / maxStep));
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = p.ccw ? p.a0 + (sweep * i) / steps : p.a0 - (sweep * i) / steps;
    pts.push(v(p.c.x + p.r * Math.cos(a), p.c.y + p.r * Math.sin(a)));
  }
  return pts;
}

export function pathBBox(paths: Path[]): { min: Vec2; max: Vec2 } {
  const min = v(Infinity, Infinity);
  const max = v(-Infinity, -Infinity);
  for (const path of paths) {
    for (const p of path.prims) {
      for (const pt of tessellate(p, (10 * Math.PI) / 180)) {
        min.x = Math.min(min.x, pt.x);
        min.y = Math.min(min.y, pt.y);
        max.x = Math.max(max.x, pt.x);
        max.y = Math.max(max.y, pt.y);
      }
    }
  }
  if (!isFinite(min.x)) {
    return { min: v(0, 0), max: v(1, 1) };
  }
  return { min, max };
}
