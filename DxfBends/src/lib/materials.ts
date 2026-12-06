// Wire material presets.
// kFactor: neutral-axis position through the wire thickness during bending
//   (bend allowance radius = pin radius + kFactor * diameter). Typical 0.3-0.5.
// springbackCoeff: overbend model — machineAngle = targetAngle * (1 + c * R/d)
//   where R is the centerline bend radius and d the wire diameter. Empirical
//   approximation of springback growing with the R/d ratio; clamped in bending.ts.

export interface MaterialPreset {
  label: string;
  kFactor: number;
  springbackCoeff: number;
}

export const MATERIALS: MaterialPreset[] = [
  { label: "Mild steel (C1018)", kFactor: 0.33, springbackCoeff: 0.015 },
  { label: "Stainless steel (304)", kFactor: 0.35, springbackCoeff: 0.022 },
  { label: "Spring steel", kFactor: 0.35, springbackCoeff: 0.03 },
  { label: "Aluminum 6061-T6", kFactor: 0.33, springbackCoeff: 0.008 },
  { label: "Copper (soft)", kFactor: 0.33, springbackCoeff: 0.005 },
];
