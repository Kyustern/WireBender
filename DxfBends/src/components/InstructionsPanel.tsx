import { useMemo, useState } from "react";
import { useMachine } from "../contexts/AppContext";
import { useOperation } from "../hooks/useOperation";
import { bendAllowance, centerlineRadius, overbendFactor } from "../lib/bending";

export function InstructionsPanel() {
  const op = useOperation();
  const { wire, head } = useMachine();
  const [copied, setCopied] = useState(false);

  const rows = useMemo(() => {
    if (!op) return [];
    return op.ops.slice(0, op.effectiveBendCount).map((o) => ({
      ...o,
      dir: o.targetAngle >= 0 ? "CCW" : "CW",
      allowance: bendAllowance(o.targetAngle, wire, head),
    }));
  }, [op, wire, head]);

  // bends taken from a DXF arc whose radius differs from the machine bend
  // radius cannot be reproduced exactly — the formed radius is always rc
  const rc = centerlineRadius(wire, head);
  const mismatches = rows.filter((r) => r.arcRadius !== undefined && Math.abs(r.arcRadius - rc) > 0.05);

  if (!op) {
    return <div className="w-80 shrink-0 border-l border-neutral-800 p-4 text-sm text-neutral-500">No path selected.</div>;
  }

  const exportJson = () => {
    const payload = {
      path: op.pathId,
      wire: { diameter: wire.diameter, kFactor: wire.kFactor, springbackCoeff: wire.springbackCoeff, material: wire.materialLabel },
      head: { pinDiameter: head.pinDiameter, armLength: head.armLength },
      overbendFactor: overbendFactor(wire, head),
      totalWireLength: op.sim.totalWireLength,
      bends: rows.map((r) => ({
        n: r.index + 1,
        feedMm: round(r.feed),
        targetAngleDeg: round(r.targetAngle),
        machineAngleDeg: round(r.machineAngle),
        direction: r.dir,
      })),
    };
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const exportCsv = () => {
    const header = "bend,feed_mm,target_angle_deg,machine_angle_deg,direction,bend_allowance_mm";
    const lines = rows.map((r) => [r.index + 1, round(r.feed), round(r.targetAngle), round(r.machineAngle), r.dir, round(r.allowance)].join(","));
    const blob = new Blob([header + "\n" + lines.join("\n") + "\n"], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "bend-instructions.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="w-80 shrink-0 h-full overflow-y-auto border-l border-neutral-800 p-4 flex flex-col gap-3 text-sm">
      <h2 className="font-semibold text-neutral-200">Bend instructions</h2>
      <p className="text-xs text-neutral-400">
        {op.pathId} · {op.effectiveBendCount}/{op.totalBends} bends · overbend ×{overbendFactor(wire, head).toFixed(3)} · wire used{" "}
        {op.sim.totalWireLength.toFixed(1)} mm
        {op.sim.truncated ? " (truncated)" : ""}
      </p>
      {mismatches.length > 0 && (
        <div className="text-xs text-amber-400/90 border border-amber-400/30 rounded px-2 py-1.5 flex flex-col gap-1">
          {mismatches.map((r) => (
            <span key={r.index}>
              Bend #{r.index + 1}: DXF radius {r.arcRadius!.toFixed(1)}mm but machine forms {rc.toFixed(1)}mm — set bending pin Ø to{" "}
              {(2 * (r.arcRadius! - wire.diameter / 2)).toFixed(1)}mm to match.
            </span>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="text-left text-neutral-400 border-b border-neutral-700">
              <th className="py-1 pr-2">#</th>
              <th className="py-1 pr-2">Feed mm</th>
              <th className="py-1 pr-2">Angle°</th>
              <th className="py-1 pr-2">Mach°</th>
              <th className="py-1">Dir</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.index} className="border-b border-neutral-800">
                <td className="py-1 pr-2 text-neutral-400">{r.index + 1}</td>
                <td className="py-1 pr-2">{r.feed.toFixed(2)}</td>
                <td className="py-1 pr-2">{r.targetAngle.toFixed(2)}</td>
                <td className="py-1 pr-2">{r.machineAngle.toFixed(2)}</td>
                <td className="py-1">{r.dir}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 mt-auto">
        <button onClick={exportJson} className="flex-1 bg-[#2d2d2d] hover:bg-[#3a3a3a] border border-neutral-600 rounded px-3 py-1.5 text-xs">
          {copied ? "Copied!" : "Copy JSON"}
        </button>
        <button onClick={exportCsv} className="flex-1 bg-[#2d2d2d] hover:bg-[#3a3a3a] border border-neutral-600 rounded px-3 py-1.5 text-xs">
          Download CSV
        </button>
      </div>
    </div>
  );
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
