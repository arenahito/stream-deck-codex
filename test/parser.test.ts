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

    expect(snapshot.fiveHour?.percentLeft).toBe(50);
    expect(snapshot.weekly?.percentLeft).toBe(70);
  });

  it("keeps a weekly primary window when the five-hour window is absent", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: {
            used_percent: 25,
            limit_window_seconds: 604_800,
            reset_at: 1_788_796_800,
          },
          secondary_window: null,
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour).toBeNull();
    expect(snapshot.weekly).toMatchObject({
      kind: "weekly",
      percentLeft: 75,
      resetAt: new Date(1_788_796_800 * 1000),
    });
  });

  it("does not treat a short secondary window as weekly", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: {
            used_percent: 20,
          },
          secondary_window: {
            used_percent: 30,
            limit_window_seconds: 18_000,
          },
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour?.percentLeft).toBe(70);
    expect(snapshot.weekly).toBeNull();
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

    expect(snapshot.fiveHour?.percentLeft).toBe(12);
    expect(snapshot.weekly?.percentLeft).toBe(100);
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

    expect(snapshot.fiveHour?.percentLeft).toBe(40);
    expect(snapshot.weekly?.percentLeft).toBe(30);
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

    expect(snapshot.fiveHour?.percentLeft).toBe(0);
    expect(snapshot.weekly?.percentLeft).toBe(50);
    expect(snapshot.weekly?.resetAt).toBeNull();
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

    expect(snapshot.fiveHour?.resetAt).toEqual(new Date(resetAt));
    expect(snapshot.weekly?.resetAt).toEqual(new Date(resetAt));
  });

  it("parses Spark windows from additional rate limits", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "GPT-5.3-Codex-Spark",
            rate_limit: {
              primary_window: {
                reset_at: "2026-05-03T14:00:00.000Z",
                used_percent: 40,
              },
              secondary_window: {
                reset_at: "2026-05-07T12:00:00.000Z",
                used_percent: 20,
              },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark).toMatchObject({
      fiveHour: {
        kind: "fiveHour",
        percentLeft: 60,
        resetAt: new Date("2026-05-03T14:00:00.000Z"),
      },
      weekly: {
        kind: "weekly",
        percentLeft: 80,
        resetAt: new Date("2026-05-07T12:00:00.000Z"),
      },
    });
  });

  it("parses Spark windows when the selected Spark candidate is the rate limit", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "GPT-5.3-Codex-Spark",
            primary_window: { percent_left: 45 },
            secondary_window: { percent_left: 46 },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark?.fiveHour?.percentLeft).toBe(45);
    expect(snapshot.spark?.weekly?.percentLeft).toBe(46);
  });

  it("uses the newest numeric Spark version when multiple Spark limits exist", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "Codex Spark",
            rate_limit: {
              primary_window: { percent_left: 10 },
              secondary_window: { percent_left: 10 },
            },
          },
          {
            limit_name: "GPT-5.9-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 59 },
              secondary_window: { percent_left: 49 },
            },
          },
          {
            limit_name: "GPT-5.10-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 90 },
              secondary_window: { percent_left: 91 },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark?.fiveHour?.percentLeft).toBe(90);
    expect(snapshot.spark?.weekly?.percentLeft).toBe(91);
  });

  it("keeps regular usage available when Spark limits are absent", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "GPT-5.10-Codex",
            rate_limit: {
              primary_window: { percent_left: 10 },
              secondary_window: { percent_left: 10 },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.fiveHour?.percentLeft).toBe(80);
    expect(snapshot.weekly?.percentLeft).toBe(70);
    expect(snapshot.spark).toBeNull();
  });

  it("ignores non-string Spark names and keeps the first unversioned Spark candidate", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: 53,
            rate_limit: {
              primary_window: { percent_left: 10 },
              secondary_window: { percent_left: 10 },
            },
          },
          {
            limit_name: "Codex Spark",
            rate_limit: {
              primary_window: { percent_left: 41 },
              secondary_window: { percent_left: 42 },
            },
          },
          {
            limit_name: "Another Spark",
            rate_limit: {
              primary_window: { percent_left: 51 },
              secondary_window: { percent_left: 52 },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark?.fiveHour?.percentLeft).toBe(41);
    expect(snapshot.spark?.weekly?.percentLeft).toBe(42);
  });

  it("keeps versioned Spark candidates ahead of unversioned Spark candidates", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "GPT-5.10-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 55 },
              secondary_window: { percent_left: 56 },
            },
          },
          {
            limit_name: "Codex Spark",
            rate_limit: {
              primary_window: { percent_left: 95 },
              secondary_window: { percent_left: 96 },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark?.fiveHour?.percentLeft).toBe(55);
    expect(snapshot.spark?.weekly?.percentLeft).toBe(56);
  });

  it("keeps the first candidate when Spark versions compare equally", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "GPT-5.10-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 61 },
              secondary_window: { percent_left: 62 },
            },
          },
          {
            limit_name: "GPT-5.10.0-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 71 },
              secondary_window: { percent_left: 72 },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark?.fiveHour?.percentLeft).toBe(61);
    expect(snapshot.spark?.weekly?.percentLeft).toBe(62);
  });

  it("compares Spark version segments with missing segments as zero", () => {
    const snapshot = parseUsageResponse(
      {
        rate_limit: {
          primary_window: { percent_left: 80 },
          secondary_window: { percent_left: 70 },
        },
        additional_rate_limits: [
          {
            limit_name: "GPT-5.10-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 61 },
              secondary_window: { percent_left: 62 },
            },
          },
          {
            limit_name: "GPT-5.10.1-Codex-Spark",
            rate_limit: {
              primary_window: { percent_left: 71 },
              secondary_window: { percent_left: 72 },
            },
          },
        ],
      },
      fixedNow,
    );

    expect(snapshot.spark?.fiveHour?.percentLeft).toBe(71);
    expect(snapshot.spark?.weekly?.percentLeft).toBe(72);
  });

  it("rejects non-object responses", () => {
    expect(() => parseUsageResponse(null, fixedNow)).toThrow("not an object");
  });

  it("keeps responses with one supported quota window", () => {
    const snapshot = parseUsageResponse(
      {
        five_hour: {
          percent_left: 99,
        },
      },
      fixedNow,
    );

    expect(snapshot.fiveHour?.percentLeft).toBe(99);
    expect(snapshot.weekly).toBeNull();
  });

  it("rejects responses without a supported quota window", () => {
    expect(() =>
      parseUsageResponse(
        {
          unrelated: true,
        },
        fixedNow,
      ),
    ).toThrow("supported usage limit");
  });
});
