import { useRef, useState } from "react";
import { useDxf, useMachine } from "../contexts/AppContext";
import { useOperation } from "../hooks/useOperation";
import { MATERIALS } from "../lib/materials";
import { HeadEditor } from "./HeadEditor";

export function ControlPanel() {
  const { loaded, loadFromText, loadError, setActivePathId, activePathId, pathState, toggleFlip } = useDxf();
  const { wire, setWire, applyMaterial, customMaterials, saveCustomMaterial, removeCustomMaterial, bendCount, setBendCount, resolution, setResolution, multiBendArcs, setMultiBendArcs } = useMachine();
  const op = useOperation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [presetName, setPresetName] = useState("Custom steel wire");
  const isCustom = customMaterials.some((m) => m.label === wire.materialLabel);

  const onFile = async (f: File) => {
    const text = await f.text();
    loadFromText(text, f.name);
  };

  const loadSample = async () => {
    const res = await fetch("/sample.dxf");
    if (res.ok) loadFromText(await res.text(), "Part Studio 1 - Sketch 1.dxf");
  };

  const total = op?.totalBends ?? 0;

  return (
    <div className="w-80 shrink-0 h-full overflow-y-auto border-r border-neutral-800 p-4 flex flex-col gap-5 text-sm">
      <section>
        <h2 className="font-semibold mb-2 text-neutral-200">DXF file</h2>
        <div className="flex gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex-1 bg-[#2d2d2d] hover:bg-[#3a3a3a] border border-neutral-600 rounded px-3 py-1.5 text-xs"
          >
            Open .dxf…
          </button>
          <button
            onClick={loadSample}
            className="flex-1 bg-[#2d2d2d] hover:bg-[#3a3a3a] border border-neutral-600 rounded px-3 py-1.5 text-xs"
          >
            Load sample
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".dxf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
              e.target.value = "";
            }}
          />
        </div>
        {loaded && (
          <p className="mt-2 text-xs text-neutral-400 truncate" title={loaded.fileName}>
            {loaded.fileName} — {loaded.paths.length} path(s)
          </p>
        )}
        {loadError && <p className="mt-2 text-xs text-red-400">Failed to parse: {loadError}</p>}
      </section>

      {loaded && (
        <section>
          <h2 className="font-semibold mb-2 text-neutral-200">Paths</h2>
          <ul className="flex flex-col gap-1">
            {loaded.rawPaths.map((p) => (
              <li
                key={p.id}
                className={`flex items-center justify-between rounded border px-2 py-1 text-xs cursor-pointer ${
                  p.id === activePathId ? "border-[#8ab4f8] bg-[#8ab4f81a]" : "border-neutral-700 hover:border-neutral-500"
                }`}
                onClick={() => setActivePathId(p.id)}
              >
                <span>
                  {p.id} {p.closed ? "(loop)" : ""} · {p.prims.length} seg
                </span>
                <button
                  title="Reverse direction"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFlip(p.id);
                  }}
                  className="border border-neutral-600 rounded px-1.5 py-0.5 hover:bg-[#3a3a3a]"
                >
                  ⇄ dir (start #{pathState(p.id).startPrim + 1})
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-neutral-500">
            Click on the canvas near a path endpoint to set the bend start point.
          </p>
        </section>
      )}

      <section>
        <h2 className="font-semibold mb-2 text-neutral-200">Wire</h2>
        <div className="flex flex-col gap-2 text-xs">
          <label className="flex flex-col gap-1">
            <span className="text-neutral-400">Material</span>
            <div className="flex gap-1">
              <select
                value={wire.materialLabel}
                onChange={(e) => applyMaterial(e.target.value)}
                className="flex-1 bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1"
              >
                {MATERIALS.map((m) => (
                  <option key={m.label}>{m.label}</option>
                ))}
                {customMaterials.length > 0 && <option disabled>──────────</option>}
                {customMaterials.map((m) => (
                  <option key={m.label}>{m.label} (custom)</option>
                ))}
              </select>
              {isCustom && (
                <button
                  title="Delete this custom preset"
                  onClick={() => removeCustomMaterial(wire.materialLabel)}
                  className="border border-neutral-600 rounded px-2 hover:bg-[#3a3a3a] text-neutral-400"
                >
                  ✕
                </button>
              )}
            </div>
          </label>
          <div className="flex gap-1">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Custom steel wire"
              className="flex-1 min-w-0 bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1 text-xs"
            />
            <button
              onClick={() => saveCustomMaterial(presetName)}
              className="bg-[#2d2d2d] hover:bg-[#3a3a3a] border border-neutral-600 rounded px-2 py-1 text-xs whitespace-nowrap"
            >
              Save preset
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <NumField label="Ø (mm)" value={wire.diameter} min={0.5} step={0.1} onChange={(n) => setWire({ diameter: n })} />
            <NumField label="K-factor" value={wire.kFactor} min={0.1} max={0.6} step={0.01} onChange={(n) => setWire({ kFactor: n })} />
            <NumField label="Springback c" value={wire.springbackCoeff} min={0} step={0.001} onChange={(n) => setWire({ springbackCoeff: n })} />
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-semibold mb-2 text-neutral-200">Bending head (top view)</h2>
        <HeadEditor />
      </section>

      <section>
        <h2 className="font-semibold mb-2 text-neutral-200">Operation</h2>
        <div className="flex flex-col gap-3 text-xs">
          <label className="flex flex-col gap-1">
            <span className="text-neutral-400">
              Curve resolution: {resolution} bend {resolution === 1 ? "op" : "ops"} per curve
            </span>
            <input
              type="range"
              min={1}
              max={60}
              value={resolution}
              onChange={(e) => setResolution(Number(e.target.value))}
            />
            <span className="text-[11px] text-neutral-500">
              Higher resolution = the piece follows the DXF curves more closely, with more bend instructions.
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={multiBendArcs}
              onChange={(e) => setMultiBendArcs(e.target.checked)}
              className="accent-[#8ab4f8]"
            />
            <span className="text-neutral-300">
              Form arcs &amp; circles with multiple small bends
            </span>
          </label>
          {op && (
            <label className="flex flex-col gap-1">
              <span className="text-neutral-400">
                Bends executed: {bendCount === Infinity ? "all" : bendCount} / {total}
              </span>
              <input
                type="range"
                min={1}
                max={Math.max(total, 1)}
                value={Math.min(bendCount, Math.max(total, 1))}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setBendCount(n >= total ? Infinity : n);
                }}
              />
              <span className="text-[11px] text-neutral-500">
                Limits how many of the computed bends the machine runs (rest of the wire stays straight).
              </span>
            </label>
          )}
        </div>
      </section>
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  min,
  max,
  step,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-neutral-400">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step ?? 1}
        onChange={(e) => onChange(Number(e.target.value))}
        className="bg-[#1a1a1a] border border-neutral-700 rounded px-2 py-1 w-full"
      />
    </label>
  );
}
