export type MeterColors = {
  readonly accent: string;
  readonly glow: string;
};

export const meterColors = (percentLeft: number): MeterColors => {
  if (percentLeft <= 10) {
    return { accent: "#ff5c7a", glow: "#ff2f68" };
  }
  if (percentLeft <= 25) {
    return { accent: "#ffcb6b", glow: "#ff9d3f" };
  }

  return { accent: "#a78bfa", glow: "#6d5dfc" };
};
