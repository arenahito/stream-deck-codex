import { describe, expect, it } from "vitest";

import { parseUsageResponse } from "../src/usage/parser.ts";
import { fixedNow } from "./helpers.ts";

describe("parseUsageResponse", () => {
  it("parses five-hour and weekly windows from direct keys", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limits: {
          five_hour: {
            percent_left: 82.2,
            reset_at: "2026-05-03T16:00:00.000Z",
          },
          rate_limited: true,
          weekly: {
            percent_left: 87,
            reset_at: 1778347200,
          },
        },
      },
      fixedNow,
    );

    expect(snapshot).toMatchObject({
      fetchedAt: fixedNow,
      fiveHour: {
        kind: "fiveHour",
        percentLeft: 82,
        resetAt: new Date("2026-05-03T16:00:00.000Z"),
      },
      rateLimited: true,
      weekly: {
        kind: "weekly",
        percentLeft: 87,
        resetAt: new Date(1778347200 * 1000),
      },
    });
  });

  it("parses alternate primary and secondary window names", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: {
            remaining: 5,
            limit: 10,
          },
          secondary_window: {
            used_percent: "30",
          },
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour.percentLeft).toBe(50);
    expect(snapshot.weekly.percentLeft).toBe(70);
  });

  it("infers windows by window duration when names drift", () => {
    const snapshot = parseUsageResponse(
      {
        short: {
          percentLeft: 12,
          window_seconds: 18_000,
        },
        long: {
          percentLeft: 101,
          window_seconds: 604_800,
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour.percentLeft).toBe(12);
    expect(snapshot.weekly.percentLeft).toBe(100);
  });

  it("skips non-object candidates while inferring windows", () => {
    const snapshot = parseUsageResponse(
      {
        ignored: "not a window",
        short: {
          percentLeft: 40,
          window: "18000",
        },
        long: {
          percentLeft: 30,
          windowSeconds: 604_800,
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour.percentLeft).toBe(40);
    expect(snapshot.weekly.percentLeft).toBe(30);
  });

  it("ignores named window candidates that do not expose a percent", () => {
    const snapshot = parseUsageResponse(
      {
        five_hour: {
          limit: 0,
        },
        weekly: {
          reset_at: "not-a-date",
        },
        primary_window: {
          percent_left: -1,
        },
        secondary_window: {
          remaining_amount: "2",
          total: "4",
        },
        rateLimitReached: false,
      },
      fixedNow,
    );

    expect(snapshot.fiveHour.percentLeft).toBe(0);
    expect(snapshot.weekly.percentLeft).toBe(50);
    expect(snapshot.weekly.resetAt).toBeNull();
    expect(snapshot.rateLimited).toBe(false);
  });

  it("parses millisecond reset timestamps", () => {
    const resetAt = Date.parse("2026-05-03T13:00:00.000Z");
    const snapshot = parseUsageResponse(
      {
        five_hour: {
          percent_left: 90,
          resetAt,
        },
        weekly: {
          percent_left: 80,
          resetAt,
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour.resetAt).toEqual(new Date(resetAt));
    expect(snapshot.weekly.resetAt).toEqual(new Date(resetAt));
  });

  it("rejects non-object responses", () => {
    expect(() => parseUsageResponse(null, fixedNow)).toThrow("not an object");
  });

  it("rejects responses without both quota windows", () => {
    expect(() =>
      parseUsageResponse(
        {
          five_hour: {
            percent_left: 99,
          },
        },
        fixedNow,
      ),
    ).toThrow("both five-hour and weekly");
  });
});
