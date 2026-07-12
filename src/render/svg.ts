import type { UsageState, UsageWindow } from "../usage/types.ts";
import { meterColors, type MeterColors, type MeterPalette } from "./colors.ts";
import { formatTimeUntil } from "./time.ts";

const WIDTH = 144;
const BAR_WIDTH = 84;
const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export type UsageDisplayMode =
  | "both"
  | "fiveHour"
  | "sparkBoth"
  | "sparkFiveHour"
  | "sparkWeekly"
  | "weekly";

export const renderUsageSvg = (
  state: UsageState,
  now = new Date(),
  mode: UsageDisplayMode = "both",
): string => {
  if ("error" in state) {
    return renderErrorSvg(state.error);
  }

  const sparkMode = mode === "sparkBoth" || mode === "sparkFiveHour" || mode === "sparkWeekly";
  const usage = sparkMode ? state.spark : state;
  const palette: MeterPalette = sparkMode ? "spark" : "codex";
  if (!usage) {
    return renderErrorSvg("Spark usage is unavailable.");
  }
  const colors = meterColors(palette);

  if (mode === "fiveHour" || mode === "sparkFiveHour") {
    return svgFrame([singleMeter(usage.fiveHour, "5H", now, colors)]);
  }

  if (mode === "weekly" || mode === "sparkWeekly") {
    return svgFrame([singleMeter(usage.weekly, "WK", now, colors)]);
  }

  return svgFrame([
    meterRow(usage.fiveHour, "5H", 13, now, colors),
    divider(70),
    meterRow(usage.weekly, "WK", 80, now, colors),
  ]);
};

export const toSvgDataUrl = (svg: string): string =>
  `data:image/svg+xml,${encodeURIComponent(svg)}`;

const renderErrorSvg = (error: string): string => {
  return svgFrame([
    fetchFailureIcon(),
    `<rect x="24" y="115" width="96" height="14" rx="7" fill="#26121c"/>`,
    `<text x="72" y="126" fill="#ff7a9a" font-size="9" font-weight="800" text-anchor="middle">${escapeXml(shortError(error))}</text>`,
  ]);
};

const fetchFailureIcon = (): string =>
  [
    `<title>usage fetch failed</title>`,
    `<circle cx="72" cy="62" r="31" fill="#111628" stroke="#343a55" stroke-width="4"/>`,
    `<path d="M57 64c0-7 5-13 12-14 4-7 15-5 17 3 6 1 10 6 10 12 0 7-6 13-13 13H61c-7 0-12-6-12-12 0-6 4-11 10-12" fill="none" stroke="#8d93aa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M59 87 87 41" stroke="#ff7a9a" stroke-width="6" stroke-linecap="round"/>`,
  ].join("");

const meterRow = (
  window: UsageWindow | null,
  label: string,
  y: number,
  now: Date,
  colors: MeterColors,
): string => {
  if (!window) {
    return unavailableMeterRow(label, y, colors);
  }

  const bar = Math.round((BAR_WIDTH * window.percentLeft) / 100);

  return [
    `<text x="13" y="${y + 36}" fill="#f8f8ff" font-size="38" font-weight="900">${window.percentLeft}%</text>`,
    `<text x="121" y="${y + 17}" fill="${colors.accent}" font-size="21" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="121" y="${y + 40}" fill="#f4f5ff" font-size="21" font-weight="900" text-anchor="middle">${formatTimeUntil(window.resetAt, now)}</text>`,
    `<rect x="15" y="${y + 47}" width="${BAR_WIDTH}" height="8" rx="4" fill="#232a3f"/>`,
    `<rect x="15" y="${y + 47}" width="${bar}" height="8" rx="4" fill="${colors.accent}"/>`,
    `<circle cx="${15 + bar}" cy="${y + 51}" r="4" fill="${colors.glow}" opacity="0.85"/>`,
  ].join("");
};

const singleMeter = (
  window: UsageWindow | null,
  label: string,
  now: Date,
  colors: MeterColors,
): string => {
  if (!window) {
    return unavailableSingleMeter(label, colors);
  }

  const progress = (RING_CIRCUMFERENCE * window.percentLeft) / 100;

  return [
    `<circle cx="72" cy="72" r="${RING_RADIUS}" fill="#080b18" stroke="#232a3f" stroke-width="11"/>`,
    `<circle cx="72" cy="72" r="${RING_RADIUS}" fill="none" stroke="${colors.accent}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${progress.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}" transform="rotate(-90 72 72)"/>`,
    `<circle cx="72" cy="72" r="43" fill="url(#bg)"/>`,
    `<text x="72" y="49" fill="${colors.accent}" font-size="21" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="72" y="82" fill="#f8f8ff" font-size="36" font-weight="900" text-anchor="middle">${window.percentLeft}%</text>`,
    `<text x="72" y="107" fill="#f4f5ff" font-size="21" font-weight="900" text-anchor="middle">${formatTimeUntil(window.resetAt, now)}</text>`,
  ].join("");
};

const unavailableMeterRow = (label: string, y: number, colors: MeterColors): string =>
  [
    `<text x="13" y="${y + 36}" fill="#8d93aa" font-size="38" font-weight="900">--</text>`,
    `<text x="121" y="${y + 17}" fill="${colors.accent}" font-size="21" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="121" y="${y + 40}" fill="#8d93aa" font-size="21" font-weight="900" text-anchor="middle">--</text>`,
    `<rect x="15" y="${y + 47}" width="${BAR_WIDTH}" height="8" rx="4" fill="#232a3f"/>`,
  ].join("");

const unavailableSingleMeter = (label: string, colors: MeterColors): string =>
  [
    `<circle cx="72" cy="72" r="${RING_RADIUS}" fill="#080b18" stroke="#232a3f" stroke-width="11"/>`,
    `<circle cx="72" cy="72" r="43" fill="url(#bg)"/>`,
    `<text x="72" y="49" fill="${colors.accent}" font-size="21" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="72" y="82" fill="#8d93aa" font-size="36" font-weight="900" text-anchor="middle">--</text>`,
  ].join("");

const divider = (y: number): string =>
  `<rect x="15" y="${y}" width="114" height="2" rx="1" fill="#202640"/>`;

const svgFrame = (content: readonly string[]): string =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${WIDTH}" viewBox="0 0 ${WIDTH} ${WIDTH}">`,
    `<defs>`,
    `<radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#101426"/><stop offset="1" stop-color="#050610"/></radialGradient>`,
    `</defs>`,
    `<rect width="${WIDTH}" height="${WIDTH}" rx="28" fill="#050610"/>`,
    `<rect x="4" y="4" width="136" height="136" rx="27" fill="url(#bg)"/>`,
    ...content,
    `</svg>`,
  ].join("");

const shortError = (error: string): string => {
  if (/HTTP\s+401|access token|auth/i.test(error)) {
    return "AUTH";
  }
  if (/HTTP\s+429|rate/i.test(error)) {
    return "LIMIT";
  }
  return "OFFLINE";
};

const escapeXml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
