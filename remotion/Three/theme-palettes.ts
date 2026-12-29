import type { Planet, Rocket } from "../../src/config";

export type ThreePalette = {
  primary: string;
  secondary: string;
  emissive: string;
  accent: string;
  ambient: string;
  starTint: string;
  nebulaTint: string;
  ringColor: string;
  surfaceStops: [string, string, string];
};

export const ROCKET_PALETTES: Record<Rocket, ThreePalette> = {
  blue: {
    primary: "#38bdf8",
    secondary: "#2563eb",
    emissive: "#0ea5e9",
    accent: "#a5f3fc",
    ambient: "#1e3a8a",
    starTint: "#bae6fd",
    nebulaTint: "#3b82f6",
    ringColor: "#7dd3fc",
    surfaceStops: ["#0f172a", "#0284c7", "#bae6fd"],
  },
  orange: {
    primary: "#fb923c",
    secondary: "#ea580c",
    emissive: "#f97316",
    accent: "#fda4af",
    ambient: "#7c2d12",
    starTint: "#fed7aa",
    nebulaTint: "#fb7185",
    ringColor: "#fdba74",
    surfaceStops: ["#431407", "#dc2626", "#fb923c"],
  },
  yellow: {
    primary: "#facc15",
    secondary: "#d97706",
    emissive: "#eab308",
    accent: "#fef08a",
    ambient: "#713f12",
    starTint: "#fef9c3",
    nebulaTint: "#f59e0b",
    ringColor: "#fde047",
    surfaceStops: ["#422006", "#ca8a04", "#fef08a"],
  },
};

export const PLANET_PALETTES: Record<Planet, ThreePalette> = {
  Ice: {
    primary: "#60a5fa",
    secondary: "#1d4ed8",
    emissive: "#38bdf8",
    accent: "#e0f2fe",
    ambient: "#1e3a8a",
    starTint: "#bae6fd",
    nebulaTint: "#38bdf8",
    ringColor: "#93c5fd",
    surfaceStops: ["#0c4a6e", "#0284c7", "#e0f2fe"],
  },
  Fire: {
    primary: "#f97316",
    secondary: "#b91c1c",
    emissive: "#ef4444",
    accent: "#fed7aa",
    ambient: "#7f1d1d",
    starTint: "#fecaca",
    nebulaTint: "#fb7185",
    ringColor: "#fb923c",
    surfaceStops: ["#450a0a", "#dc2626", "#fdba74"],
  },
  Gold: {
    primary: "#facc15",
    secondary: "#b45309",
    emissive: "#eab308",
    accent: "#fef9c3",
    ambient: "#78350f",
    starTint: "#fef08a",
    nebulaTint: "#f59e0b",
    ringColor: "#fde047",
    surfaceStops: ["#451a03", "#d97706", "#fef08a"],
  },
  Silver: {
    primary: "#cbd5e1",
    secondary: "#475569",
    emissive: "#94a3b8",
    accent: "#f8fafc",
    ambient: "#334155",
    starTint: "#e2e8f0",
    nebulaTint: "#94a3b8",
    ringColor: "#cbd5e1",
    surfaceStops: ["#1e293b", "#64748b", "#f1f5f9"],
  },
  Leafy: {
    primary: "#4ade80",
    secondary: "#15803d",
    emissive: "#22c55e",
    accent: "#dcfce7",
    ambient: "#14532d",
    starTint: "#bbf7d0",
    nebulaTint: "#34d399",
    ringColor: "#86efac",
    surfaceStops: ["#052e16", "#16a34a", "#bbf7d0"],
  },
};
