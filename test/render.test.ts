import { describe, expect, it } from "vitest";

import { meterColors } from "../src/render/colors.ts";
import { renderUsageSvg, toSvgDataUrl } from "../src/render/svg.ts";
import { formatTimeUntil } from "../src/render/time.ts";
import { fixedNow, usageSnapshot } from "./helpers.ts";

describe("formatTimeUntil", () => {
  it("formats missing reset times", () => {
    expect(formatTimeUntil(null, fixedNow)).toBe("--");
  });

  it("formats minute, hour, and day distances", () => {
    expect(formatTimeUntil(new Date("2026-05-03T12:04:01.000Z"), fixedNow)).toBe("5m");
    expect(formatTimeUntil(new Date("2026-05-03T15:01:00.000Z"), fixedNow)).toBe("4h");
    expect(formatTimeUntil(new Date("2026-05-09T12:00:00.000Z"), fixedNow)).toBe("6d");
  });

  it("never displays negative time", () => {
    expect(formatTimeUntil(new Date("2026-05-03T11:59:00.000Z"), fixedNow)).toBe("0m");
  });
});

describe("meterColors", () => {
  it("uses fixed colors for Codex and Spark meters", () => {
    expect(meterColors()).toEqual({ accent: "#a78bfa", glow: "#6d5dfc" });
    expect(meterColors("codex")).toEqual({ accent: "#a78bfa", glow: "#6d5dfc" });
    expect(meterColors("spark")).toEqual({ accent: "#22c55e", glow: "#16a34a" });
  });
});

describe("renderUsageSvg", () => {
  it("renders the healthy usage meter", () => {
    const svg = renderUsageSvg(usageSnapshot(), fixedNow);

    expect(svg).toContain("<svg");
    expect(svg).toContain("82%");
    expect(svg).toContain("87%");
    expect(svg).toContain("5H");
    expect(svg).toContain("WK");
    expect(svg).toContain("4h");
    expect(svg).toContain("6d");
    expect(svg).toContain("#a78bfa");
  });

  it("renders the five-hour single meter as a circular gauge", () => {
    const svg = renderUsageSvg(usageSnapshot(), fixedNow, "fiveHour");

    expect(svg).toContain("82%");
    expect(svg).toContain("5H");
    expect(svg).toContain("4h");
    expect(svg).not.toContain("87%");
    expect(svg).not.toContain("WK");
    expect(svg).toContain('stroke-dasharray="278.22 339.29"');
    expect(svg).toContain('transform="rotate(-90 72 72)"');
    expect(svg).toContain('stroke="#a78bfa"');
  });

  it("renders the weekly single meter as a circular gauge", () => {
    const svg = renderUsageSvg(usageSnapshot(), fixedNow, "weekly");

    expect(svg).toContain("87%");
    expect(svg).toContain("WK");
    expect(svg).toContain("6d");
    expect(svg).not.toContain("82%");
    expect(svg).not.toContain("5H");
    expect(svg).toContain('stroke-dasharray="295.18 339.29"');
  });

  it("renders an unavailable marker for a missing five-hour window", () => {
    const snapshot = usageSnapshot();
    const svg = renderUsageSvg({ ...snapshot, fiveHour: null }, fixedNow, "both");

    expect(svg).toContain(">--</text>");
    expect(svg).toContain("87%");
    expect(svg).not.toContain("usage fetch failed");
  });

  it("renders an unavailable marker in a missing single meter", () => {
    const snapshot = usageSnapshot();
    const svg = renderUsageSvg({ ...snapshot, fiveHour: null }, fixedNow, "fiveHour");

    expect(svg).toContain(">--</text>");
    expect(svg).toContain(">5H</text>");
    expect(svg).not.toContain("usage fetch failed");
  });

  it("renders low regular usage with the fixed Codex color", () => {
    const svg = renderUsageSvg(usageSnapshot(9, 24), fixedNow);

    expect(svg).toContain("#a78bfa");
    expect(svg).toContain("#6d5dfc");
    expect(svg).not.toContain("#ff5c7a");
    expect(svg).not.toContain("#ffcb6b");
  });

  it("renders Spark usage meters with the fixed turquoise color", () => {
    const svg = renderUsageSvg(usageSnapshot(), fixedNow, "sparkBoth");

    expect(svg).toContain("64%");
    expect(svg).toContain("71%");
    expect(svg).toContain("5H");
    expect(svg).toContain("WK");
    expect(svg).toContain("#22c55e");
    expect(svg).toContain("#16a34a");
    expect(svg).not.toContain("#a78bfa");
  });

  it("renders Spark single meters", () => {
    const fiveHourSvg = renderUsageSvg(usageSnapshot(), fixedNow, "sparkFiveHour");
    const weeklySvg = renderUsageSvg(usageSnapshot(), fixedNow, "sparkWeekly");

    expect(fiveHourSvg).toContain("64%");
    expect(fiveHourSvg).toContain("5H");
    expect(fiveHourSvg).not.toContain("71%");
    expect(weeklySvg).toContain("71%");
    expect(weeklySvg).toContain("WK");
    expect(weeklySvg).not.toContain("64%");
  });

  it("renders a Spark error when Spark usage is missing", () => {
    const snapshot = {
      ...usageSnapshot(),
      spark: null,
    };
    const svg = renderUsageSvg(snapshot, fixedNow, "sparkBoth");

    expect(svg).toContain("usage fetch failed");
    expect(svg).toContain("OFFLINE");
    expect(svg).not.toContain("82%");
    expect(svg).not.toContain("87%");
  });

  it("renders error state with a fetch-failure icon instead of previous values", () => {
    const svg = renderUsageSvg(
      {
        error: "Codex usage request failed with HTTP 401.",
        fetchedAt: fixedNow,
        previous: usageSnapshot(9, 24),
      },
      fixedNow,
    );

    expect(svg).toContain("usage fetch failed");
    expect(svg).not.toContain("9%");
    expect(svg).not.toContain("24%");
    expect(svg).not.toContain("5H");
    expect(svg).not.toContain("WK");
    expect(svg).toContain("AUTH");
  });

  it("renders five-hour error state with the fetch-failure icon", () => {
    const svg = renderUsageSvg(
      {
        error: "Codex usage request failed with HTTP 401.",
        fetchedAt: fixedNow,
        previous: usageSnapshot(9, 24),
      },
      fixedNow,
      "fiveHour",
    );

    expect(svg).toContain("usage fetch failed");
    expect(svg).not.toContain("9%");
    expect(svg).not.toContain("5H");
    expect(svg).not.toContain("24%");
    expect(svg).toContain("AUTH");
  });

  it("renders weekly error state with the fetch-failure icon", () => {
    const svg = renderUsageSvg(
      {
        error: "Codex usage request failed with HTTP 401.",
        fetchedAt: fixedNow,
        previous: usageSnapshot(9, 24),
      },
      fixedNow,
      "weekly",
    );

    expect(svg).toContain("usage fetch failed");
    expect(svg).not.toContain("24%");
    expect(svg).not.toContain("WK");
    expect(svg).not.toContain("9%");
    expect(svg).toContain("AUTH");
  });

  it("renders error state without previous values as the same fetch-failure icon", () => {
    const svg = renderUsageSvg(
      {
        error: "network down",
        fetchedAt: fixedNow,
        previous: null,
      },
      fixedNow,
    );

    expect(svg).toContain("usage fetch failed");
    expect(svg).not.toContain("Codex");
    expect(svg).not.toContain("usage unavailable");
    expect(svg).toContain("OFFLINE");
  });

  it("renders limit error labels", () => {
    const svg = renderUsageSvg(
      {
        error: "HTTP 429 rate limit",
        fetchedAt: fixedNow,
        previous: null,
      },
      fixedNow,
    );

    expect(svg).toContain("LIMIT");
  });
});

describe("toSvgDataUrl", () => {
  it("encodes SVG as a data URL", () => {
    expect(toSvgDataUrl("<svg><text>82%</text></svg>")).toBe(
      "data:image/svg+xml,%3Csvg%3E%3Ctext%3E82%25%3C%2Ftext%3E%3C%2Fsvg%3E",
    );
  });
});
