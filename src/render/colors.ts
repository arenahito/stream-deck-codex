export type MeterColors = {
  readonly accent: string;
  readonly glow: string;
};

export type MeterPalette = "codex" | "spark";

export const meterColors = (palette: MeterPalette = "codex"): MeterColors => {
  if (palette === "spark") {
    return { accent: "#22c55e", glow: "#16a34a" };
  }

  return { accent: "#a78bfa", glow: "#6d5dfc" };
};
