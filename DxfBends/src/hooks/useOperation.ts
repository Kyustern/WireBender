import { useMemo } from "react";
import { useDxf, useMachine } from "../contexts/AppContext";
import {
  computeBendOps,
  simulateWire,
  applyMachineAngles,
  targetPolyline,
  centerlineRadius,
  type SimResult,
  type BendOp,
} from "../lib/bending";
import { smoothPathByCount, type Path } from "../lib/geometry";

export interface Operation {
  pathId: string;
  /** Smoothed path at the current resolution (what the ops are derived from). */
  path: Path;
  totalBends: number;
  ops: BendOp[];
  sim: SimResult;
  target: { x: number; y: number }[];
  effectiveBendCount: number;
}

/** Derives the bend operations and simulated wire for the active path. */
export function useOperation(): Operation | null {
  const { loaded, activePathId, pathState } = useDxf();
  const { wire, head, bendCount, resolution, multiBendArcs } = useMachine();

  return useMemo(() => {
    if (!loaded || !activePathId) return null;
    const rawPath = loaded.rawPaths.find((p) => p.id === activePathId);
    if (!rawPath) return null;
    const path = smoothPathByCount(rawPath, resolution, multiBendArcs);
    const st = pathState(activePathId);
    const startPrim = Math.min(st.startPrim, path.prims.length - 1);
    const rc = centerlineRadius(wire, head);
    const rawOps = computeBendOps(path, startPrim, st.flip, rc);
    const ops = applyMachineAngles(rawOps, wire, head);
    const totalBends = ops.length;
    const effectiveBendCount = Math.min(bendCount, totalBends);
    const sim = simulateWire(ops, effectiveBendCount, wire, head);
    const target = targetPolyline(path, startPrim, st.flip);
    return { pathId: activePathId, path, totalBends, ops, sim, target, effectiveBendCount };
  }, [loaded, activePathId, pathState, wire, head, bendCount, resolution]);
}
