import { describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { defaultAuthPath, loadCodexAuth, readTextFile } from "../src/usage/auth.ts";

describe("loadCodexAuth", () => {
  it("loads access token and account id from the Codex auth file", async () => {
    await expect(
      loadCodexAuth("auth.json", async () =>
        JSON.stringify({
          tokens: {
            access_token: "access",
            account_id: "account",
          },
        }),
      ),
    ).resolves.toEqual({
      accessToken: "access",
      accountId: "account",
    });
  });

  it("builds the default Codex auth path", () => {
    expect(defaultAuthPath()).toMatch(/\.codex[\\/]auth\.json$/);
  });

  it("can read auth JSON from disk", async () => {
    const dir = await mkdtemp(join(tmpdir(), "codex-auth-test-"));
    const authPath = join(dir, "auth.json");

    try {
      await writeFile(
        authPath,
        JSON.stringify({
          tokens: {
            access_token: "disk-access",
            account_id: "disk-account",
          },
        }),
      );

      await expect(loadCodexAuth(authPath)).resolves.toEqual({
        accessToken: "disk-access",
        accountId: "disk-account",
      });
      await expect(readTextFile(authPath)).resolves.toContain("disk-access");
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  it("rejects auth files without tokens", async () => {
    await expect(loadCodexAuth("auth.json", async () => "{}")).rejects.toThrow("tokens");
  });

  it("rejects auth files without an access token", async () => {
    await expect(
      loadCodexAuth("auth.json", async () =>
        JSON.stringify({
          tokens: {
            account_id: "account",
          },
        }),
      ),
    ).rejects.toThrow("access token");
  });

  it("rejects auth files without an account id", async () => {
    await expect(
      loadCodexAuth("auth.json", async () =>
        JSON.stringify({
          tokens: {
            access_token: "access",
          },
        }),
      ),
    ).rejects.toThrow("account id");
  });
});
