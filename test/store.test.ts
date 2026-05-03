import { describe, expect, it } from "vitest";

import { UsageStore } from "../src/usage/store.ts";
import { fixedNow, usageSnapshot } from "./helpers.ts";

describe("UsageStore", () => {
  it("returns successful snapshots", async () => {
    const store = new UsageStore(
      {
        fetchUsage: async () => usageSnapshot(),
      },
      () => fixedNow,
    );

    await expect(store.refresh()).resolves.toMatchObject({
      fiveHour: { percentLeft: 82 },
      weekly: { percentLeft: 87 },
    });
  });

  it("returns failures with the last successful snapshot", async () => {
    let shouldFail = false;
    const store = new UsageStore(
      {
        fetchUsage: async () => {
          if (shouldFail) {
            throw new Error("network down");
          }
          return usageSnapshot();
        },
      },
      () => fixedNow,
    );

    await store.refresh();
    shouldFail = true;

    await expect(store.refresh()).resolves.toMatchObject({
      error: "network down",
      fetchedAt: fixedNow,
      previous: {
        fiveHour: { percentLeft: 82 },
      },
    });
  });

  it("normalizes unknown thrown values", async () => {
    const store = new UsageStore(
      {
        fetchUsage: async () => {
          throw "bad";
        },
      },
      () => fixedNow,
    );

    await expect(store.refresh()).resolves.toMatchObject({
      error: "Unknown usage error.",
      previous: null,
    });
  });

  it("uses the current time by default for failures", async () => {
    const store = new UsageStore({
      fetchUsage: async () => {
        throw new Error("boom");
      },
    });

    const before = Date.now();
    const state = await store.refresh();
    const after = Date.now();

    expect("fetchedAt" in state ? state.fetchedAt.getTime() : 0).toBeGreaterThanOrEqual(before);
    expect("fetchedAt" in state ? state.fetchedAt.getTime() : 0).toBeLessThanOrEqual(after);
  });
});
