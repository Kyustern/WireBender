import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { parseDxf, type LoadedDxf } from "../lib/dxf";
import { MATERIALS, type MaterialPreset } from "../lib/materials";
import type { HeadParams, WireParams } from "../lib/bending";
import { v, type Vec2 } from "../lib/geometry";

// ---------- DXF / toolpath state ----------

export interface PathState {
  /** Index of the prim at which the (closed) path starts. */
  startPrim: number;
  /** Reverse traversal direction. */
  flip: boolean;
}

interface DxfContextValue {
  loaded: LoadedDxf | null;
  loadFromText: (text: string, fileName: string) => void;
  loadError: string | null;
  pathStates: Record<string, PathState>;
  pathState: (id: string) => PathState;
  setStartPrim: (id: string, primIndex: number) => void;
  toggleFlip: (id: string) => void;
  activePathId: string | null;
  setActivePathId: (id: string) => void;
}

const DxfContext = createContext<DxfContextValue | null>(null);

export function DxfProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<LoadedDxf | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pathStates, setPathStates] = useState<Record<string, PathState>>({});
  const [activePathId, setActivePathId] = useState<string | null>(null);

  const loadFromText = useCallback((text: string, fileName: string) => {
    try {
      const result = parseDxf(text, fileName);
      setLoaded(result);
      setLoadError(null);
      const states: Record<string, PathState> = {};
      for (const p of result.paths) states[p.id] = { startPrim: 0, flip: false };
      setPathStates(states);
      setActivePathId(result.paths[0]?.id ?? null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const pathState = useCallback(
    (id: string): PathState => pathStates[id] ?? { startPrim: 0, flip: false },
    [pathStates],
  );

  const setStartPrim = useCallback((id: string, primIndex: number) => {
    setPathStates((s) => ({ ...s, [id]: { ...(s[id] ?? { startPrim: 0, flip: false }), startPrim: primIndex } }));
  }, []);

  const toggleFlip = useCallback((id: string) => {
    setPathStates((s) => {
      const cur = s[id] ?? { startPrim: 0, flip: false };
      return { ...s, [id]: { ...cur, flip: !cur.flip } };
    });
  }, []);

  const value = useMemo(
    () => ({ loaded, loadFromText, loadError, pathStates, pathState, setStartPrim, toggleFlip, activePathId, setActivePathId }),
    [loaded, loadFromText, loadError, pathStates, pathState, setStartPrim, toggleFlip, activePathId],
  );
  return <DxfContext.Provider value={value}>{children}</DxfContext.Provider>;
}

export function useDxf(): DxfContextValue {
  const ctx = useContext(DxfContext);
  if (!ctx) throw new Error("useDxf must be used inside DxfProvider");
  return ctx;
}

// ---------- Machine (wire + bending head + operation) state ----------

export const DEFAULT_WIRE: WireParams = {
  materialLabel: MATERIALS[0]!.label,
  diameter: 4,
  kFactor: MATERIALS[0]!.kFactor,
  springbackCoeff: MATERIALS[0]!.springbackCoeff,
};

export const DEFAULT_HEAD: HeadParams = {
  pinDiameter: 20,
  armLength: 60,
  fixedPins: [v(-14, -8), v(-14, 8)],
};

const HEAD_STORAGE_KEY = "wirebender:bending-head:v1";

const isVec2 = (p: unknown): p is Vec2 =>
  typeof p === "object" && p !== null &&
  Number.isFinite((p as Vec2).x) && Number.isFinite((p as Vec2).y);

function loadHead(): HeadParams {
  try {
    const raw = localStorage.getItem(HEAD_STORAGE_KEY);
    if (!raw) return DEFAULT_HEAD;
    const parsed = JSON.parse(raw) as Partial<HeadParams>;
    if (
      typeof parsed.pinDiameter === "number" && parsed.pinDiameter > 0 &&
      typeof parsed.armLength === "number" && parsed.armLength > 0 &&
      Array.isArray(parsed.fixedPins) && parsed.fixedPins.length === 2 &&
      isVec2(parsed.fixedPins[0]) && isVec2(parsed.fixedPins[1])
    ) {
      return {
        pinDiameter: parsed.pinDiameter,
        armLength: parsed.armLength,
        fixedPins: [parsed.fixedPins[0], parsed.fixedPins[1]],
      };
    }
  } catch {
    // corrupted or unavailable storage — fall back to defaults
  }
  return DEFAULT_HEAD;
}

export interface CustomMaterial extends MaterialPreset {
  diameter: number;
}

const MATERIALS_STORAGE_KEY = "wirebender:custom-materials:v1";

function loadCustomMaterials(): CustomMaterial[] {
  try {
    const raw = localStorage.getItem(MATERIALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is CustomMaterial =>
        typeof m === "object" && m !== null &&
        typeof (m as CustomMaterial).label === "string" &&
        Number.isFinite((m as CustomMaterial).kFactor) &&
        Number.isFinite((m as CustomMaterial).springbackCoeff) &&
        Number.isFinite((m as CustomMaterial).diameter),
    );
  } catch {
    return [];
  }
}

interface MachineContextValue {
  wire: WireParams;
  setWire: (w: Partial<WireParams>) => void;
  applyMaterial: (label: string) => void;
  customMaterials: CustomMaterial[];
  saveCustomMaterial: (name: string) => void;
  removeCustomMaterial: (label: string) => void;
  head: HeadParams;
  setHead: (h: Partial<HeadParams>) => void;
  setFixedPin: (index: 0 | 1, p: Vec2) => void;
  bendCount: number;
  setBendCount: (n: number) => void;
  /** Bend operations generated per curve (piece resolution). */
  resolution: number;
  setResolution: (n: number) => void;
  /** Decompose arcs/circles into multiple small bends instead of one wrap. */
  multiBendArcs: boolean;
  setMultiBendArcs: (b: boolean) => void;
}

const MachineContext = createContext<MachineContextValue | null>(null);

export function MachineProvider({ children }: { children: ReactNode }) {
  const [wire, setWireState] = useState<WireParams>(DEFAULT_WIRE);
  const [head, setHeadState] = useState<HeadParams>(loadHead);
  const [bendCount, setBendCount] = useState<number>(Infinity);
  const [resolution, setResolution] = useState<number>(12);
  const [multiBendArcs, setMultiBendArcs] = useState<boolean>(false);
  const [customMaterials, setCustomMaterials] = useState<CustomMaterial[]>(loadCustomMaterials);

  // persist custom wire presets
  useEffect(() => {
    try {
      localStorage.setItem(MATERIALS_STORAGE_KEY, JSON.stringify(customMaterials));
    } catch {
      // storage unavailable — keep session-only state
    }
  }, [customMaterials]);

  // persist bending head dimensions so they survive reloads
  useEffect(() => {
    try {
      localStorage.setItem(HEAD_STORAGE_KEY, JSON.stringify(head));
    } catch {
      // storage unavailable — keep session-only state
    }
  }, [head]);

  const setWire = useCallback((w: Partial<WireParams>) => {
    setWireState((s) => ({ ...s, ...w }));
  }, []);

  const applyMaterial = useCallback(
    (label: string) => {
      const builtin = MATERIALS.find((mm) => mm.label === label);
      const custom = customMaterials.find((mm) => mm.label === label);
      const m = builtin ?? custom;
      if (m) {
        setWireState((s) => ({
          ...s,
          materialLabel: label,
          kFactor: m.kFactor,
          springbackCoeff: m.springbackCoeff,
          ...(custom ? { diameter: custom.diameter } : {}),
        }));
      }
    },
    [customMaterials],
  );

  const saveCustomMaterial = useCallback(
    (name: string) => {
      const label = name.trim();
      if (!label) return;
      setWireState((w) => {
        setCustomMaterials((list) => {
          const entry: CustomMaterial = {
            label,
            kFactor: w.kFactor,
            springbackCoeff: w.springbackCoeff,
            diameter: w.diameter,
          };
          const others = list.filter((m) => m.label !== label);
          return [...others, entry];
        });
        return { ...w, materialLabel: label };
      });
    },
    [],
  );

  const removeCustomMaterial = useCallback((label: string) => {
    setCustomMaterials((list) => list.filter((m) => m.label !== label));
  }, []);

  const setHead = useCallback((h: Partial<HeadParams>) => {
    setHeadState((s) => ({ ...s, ...h }));
  }, []);

  const setFixedPin = useCallback((index: 0 | 1, p: Vec2) => {
    setHeadState((s) => {
      const pins: [Vec2, Vec2] = [...s.fixedPins];
      pins[index] = p;
      return { ...s, fixedPins: pins };
    });
  }, []);

  const value = useMemo(
    () => ({ wire, setWire, applyMaterial, customMaterials, saveCustomMaterial, removeCustomMaterial, head, setHead, setFixedPin, bendCount, setBendCount, resolution, setResolution, multiBendArcs, setMultiBendArcs }),
    [wire, setWire, applyMaterial, customMaterials, saveCustomMaterial, removeCustomMaterial, head, setHead, setFixedPin, bendCount, resolution, multiBendArcs],
  );
  return <MachineContext.Provider value={value}>{children}</MachineContext.Provider>;
}

export function useMachine(): MachineContextValue {
  const ctx = useContext(MachineContext);
  if (!ctx) throw new Error("useMachine must be used inside MachineProvider");
  return ctx;
}
