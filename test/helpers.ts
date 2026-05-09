import type { UsageSnapshot } from "../src/usage/types.ts";

export const fixedNow = new Date("2026-05-03T12:00:00.000Z");

export const usageSnapshot = (fiveHourPercent = 82, weeklyPercent = 87): UsageSnapshot => ({
  fetchedAt: fixedNow,
  fiveHour: {
    kind: "fiveHour",
    percentLeft: fiveHourPercent,
    resetAt: new Date("2026-05-03T16:00:00.000Z"),
  },
  rateLimited: false,
  spark: {
    fiveHour: {
      kind: "fiveHour",
      percentLeft: 64,
      resetAt: new Date("2026-05-03T15:00:00.000Z"),
    },
    rateLimited: false,
    weekly: {
      kind: "weekly",
      percentLeft: 71,
      resetAt: new Date("2026-05-08T12:00:00.000Z"),
    },
  },
  weekly: {
    kind: "weekly",
    percentLeft: weeklyPercent,
    resetAt: new Date("2026-05-09T12:00:00.000Z"),
  },
});
