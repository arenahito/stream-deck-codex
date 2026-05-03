import type { CodexAuth, UsageSnapshot } from "./types.ts";
import { parseUsageResponse } from "./parser.ts";

export type UsageClientOptions = {
  readonly auth: () => Promise<CodexAuth>;
  readonly endpoint?: string;
  readonly fetchImpl?: typeof fetch;
  readonly now?: () => Date;
};

const DEFAULT_ENDPOINT = "https://chatgpt.com/backend-api/wham/usage";

export class UsageClient {
  readonly #auth: () => Promise<CodexAuth>;
  readonly #endpoint: string;
  readonly #fetch: typeof fetch;
  readonly #now: () => Date;

  constructor(options: UsageClientOptions) {
    this.#auth = options.auth;
    this.#endpoint = options.endpoint ?? DEFAULT_ENDPOINT;
    this.#fetch = options.fetchImpl ?? fetch;
    this.#now = options.now ?? (() => new Date());
  }

  async fetchUsage(): Promise<UsageSnapshot> {
    const auth = await this.#auth();
    const response = await this.#fetch(this.#endpoint, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${auth.accessToken}`,
        "ChatGPT-Account-Id": auth.accountId,
      },
      method: "GET",
    });

    if (!response.ok) {
      throw new Error(`Codex usage request failed with HTTP ${response.status}.`);
    }

    return parseUsageResponse(await response.json(), this.#now());
  }
}
