import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import type { CodexAuth } from "./types.ts";

type ReadText = (path: string) => Promise<string>;

export const defaultAuthPath = (): string => join(homedir(), ".codex", "auth.json");

export const readTextFile: ReadText = (path) => readFile(path, "utf8");

export const loadCodexAuth = async (
  authPath = defaultAuthPath(),
  readText: ReadText = readTextFile,
): Promise<CodexAuth> => {
  const raw = await readText(authPath);
  const json: unknown = JSON.parse(raw);

  if (!isRecord(json) || !isRecord(json.tokens)) {
    throw new Error("Codex auth file does not contain tokens.");
  }

  const accessToken = json.tokens.access_token;
  const accountId = json.tokens.account_id;

  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new Error("Codex auth file does not contain an access token.");
  }

  if (typeof accountId !== "string" || accountId.length === 0) {
    throw new Error("Codex auth file does not contain an account id.");
  }

  return { accessToken, accountId };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
