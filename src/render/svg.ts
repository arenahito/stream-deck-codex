import type { UsageSnapshot, UsageState, UsageWindow } from "../usage/types.ts";
import { meterColors } from "./colors.ts";
import { formatTimeUntil } from "./time.ts";

const WIDTH = 144;
const BAR_WIDTH = 84;
const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export type UsageDisplayMode = "both" | "fiveHour" | "weekly";

export const renderUsageSvg = (
  state: UsageState,
  now = new Date(),
  mode: UsageDisplayMode = "both",
): string => {
  if ("error" in state) {
    return renderErrorSvg(state.error, state.previous, now, mode);
  }

  if (mode === "fiveHour") {
    return svgFrame([singleMeter(state.fiveHour, "5H", now)]);
  }

  if (mode === "weekly") {
    return svgFrame([singleMeter(state.weekly, "WK", now)]);
  }

  return svgFrame([
    meterRow(state.fiveHour, "5H", 13, now),
    divider(70),
    meterRow(state.weekly, "WK", 80, now),
  ]);
};

export const toSvgDataUrl = (svg: string): string =>
  `data:image/svg+xml,${encodeURIComponent(svg)}`;

const renderErrorSvg = (
  error: string,
  previous: UsageSnapshot | null,
  now: Date,
  mode: UsageDisplayMode,
): string => {
  const fallback = previous
    ? renderPrevious(previous, now, mode)
    : [
        `<text x="72" y="62" fill="#f7f7fb" font-size="18" font-weight="800" text-anchor="middle">Codex</text>`,
        `<text x="72" y="86" fill="#8d93aa" font-size="11" font-weight="700" text-anchor="middle">usage unavailable</text>`,
      ];

  return svgFrame([
    ...fallback,
    `<rect x="24" y="115" width="96" height="14" rx="7" fill="#26121c"/>`,
    `<text x="72" y="126" fill="#ff7a9a" font-size="9" font-weight="800" text-anchor="middle">${escapeXml(shortError(error))}</text>`,
  ]);
};

const renderPrevious = (previous: UsageSnapshot, now: Date, mode: UsageDisplayMode): string[] => {
  if (mode === "fiveHour") {
    return [mutedSingleMeter(previous.fiveHour, "5H", now)];
  }

  if (mode === "weekly") {
    return [mutedSingleMeter(previous.weekly, "WK", now)];
  }

  return [
    mutedMeterRow(previous.fiveHour, "5H", 34, now),
    mutedMeterRow(previous.weekly, "WK", 92, now),
  ];
};

const meterRow = (window: UsageWindow, label: string, y: number, now: Date): string => {
  const colors = meterColors(window.percentLeft);
  const bar = Math.round((BAR_WIDTH * window.percentLeft) / 100);

  return [
    `<text x="13" y="${y + 36}" fill="#f8f8ff" font-size="38" font-weight="900">${window.percentLeft}%</text>`,
    `<text x="121" y="${y + 17}" fill="${colors.accent}" font-size="19" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="121" y="${y + 40}" fill="#f4f5ff" font-size="18" font-weight="900" text-anchor="middle">${formatTimeUntil(window.resetAt, now)}</text>`,
    `<rect x="15" y="${y + 47}" width="${BAR_WIDTH}" height="8" rx="4" fill="#232a3f"/>`,
    `<rect x="15" y="${y + 47}" width="${bar}" height="8" rx="4" fill="${colors.accent}"/>`,
    `<circle cx="${15 + bar}" cy="${y + 51}" r="4" fill="${colors.glow}" opacity="0.85"/>`,
  ].join("");
};

const mutedMeterRow = (window: UsageWindow, label: string, y: number, now: Date): string =>
  [
    `<text x="28" y="${y}" fill="#717891" font-size="20" font-weight="900">${window.percentLeft}%</text>`,
    `<text x="104" y="${y}" fill="#717891" font-size="12" font-weight="800" text-anchor="middle">${label} ${formatTimeUntil(window.resetAt, now)}</text>`,
  ].join("");

const singleMeter = (window: UsageWindow, label: string, now: Date): string => {
  const colors = meterColors(window.percentLeft);
  const progress = (RING_CIRCUMFERENCE * window.percentLeft) / 100;

  return [
    `<circle cx="72" cy="72" r="${RING_RADIUS}" fill="#080b18" stroke="#232a3f" stroke-width="11"/>`,
    `<circle cx="72" cy="72" r="${RING_RADIUS}" fill="none" stroke="${colors.accent}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${progress.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}" transform="rotate(-90 72 72)"/>`,
    `<circle cx="72" cy="72" r="43" fill="url(#bg)"/>`,
    `<text x="72" y="49" fill="${colors.accent}" font-size="20" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="72" y="82" fill="#f8f8ff" font-size="36" font-weight="900" text-anchor="middle">${window.percentLeft}%</text>`,
    `<text x="72" y="107" fill="#f4f5ff" font-size="19" font-weight="900" text-anchor="middle">${formatTimeUntil(window.resetAt, now)}</text>`,
  ].join("");
};

const mutedSingleMeter = (window: UsageWindow, label: string, now: Date): string =>
  [
    `<circle cx="72" cy="72" r="${RING_RADIUS}" fill="#080b18" stroke="#232a3f" stroke-width="11"/>`,
    `<text x="72" y="49" fill="#717891" font-size="20" font-weight="900" text-anchor="middle">${label}</text>`,
    `<text x="72" y="82" fill="#717891" font-size="36" font-weight="900" text-anchor="middle">${window.percentLeft}%</text>`,
    `<text x="72" y="107" fill="#717891" font-size="18" font-weight="800" text-anchor="middle">${formatTimeUntil(window.resetAt, now)}</text>`,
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
