import { afterEach, describe, expect, it, vi } from "vitest";

import { UsageClient } from "../src/usage/client.ts";
import { fixedNow } from "./helpers.ts";

describe("UsageClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests Codex usage with auth headers and parses the response", async () => {
    const fetchImpl = vi.fn(async () => ({
      json: async () => ({
        rate_limits: {
          five_hour: { percent_left: 80 },
          weekly: { percent_left: 70 },
        },
      }),
      ok: true,
      status: 200,
    })) as unknown as typeof fetch;

    const client = new UsageClient({
      auth: async () => ({ accessToken: "token", accountId: "account" }),
      endpoint: "https://example.test/usage",
      fetchImpl,
      now: () => fixedNow,
    });

    await expect(client.fetchUsage()).resolves.toMatchObject({
      fetchedAt: fixedNow,
      fiveHour: { percentLeft: 80 },
      weekly: { percentLeft: 70 },
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://example.test/usage", {
      headers: {
        Accept: "application/json",
        Authorization: "Bearer token",
        "ChatGPT-Account-Id": "account",
      },
      method: "GET",
    });
  });

  it("raises an error for non-2xx responses", async () => {
    const client = new UsageClient({
      auth: async () => ({ accessToken: "token", accountId: "account" }),
      fetchImpl: vi.fn(async () => ({
        ok: false,
        status: 401,
      })) as unknown as typeof fetch,
    });

    await expect(client.fetchUsage()).rejects.toThrow("HTTP 401");
  });

  it("uses default endpoint, fetch, and current time when options are omitted", async () => {
    const fetchImpl = vi.fn(async () => ({
      json: async () => ({
        rate_limits: {
          five_hour: { percent_left: 60 },
          weekly: { percent_left: 50 },
        },
      }),
      ok: true,
      status: 200,
    })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchImpl);

    const before = Date.now();
    const snapshot = await new UsageClient({
      auth: async () => ({ accessToken: "token", accountId: "account" }),
    }).fetchUsage();
    const after = Date.now();

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://chatgpt.com/backend-api/wham/usage",
      expect.any(Object),
    );
    expect(snapshot.fetchedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(snapshot.fetchedAt.getTime()).toBeLessThanOrEqual(after);
  });
});
