export type MeterColors = {
  readonly accent: string;
  readonly glow: string;
};

export type MeterPalette = "codex" | "spark";

export const meterColors = (palette: MeterPalette = "codex"): MeterColors => {
  if (palette === "spark") {
    return { accent: "#2dd4bf", glow: "#14b8a6" };
  }

  return { accent: "#a78bfa", glow: "#6d5dfc" };
};
