import type { UsageState, UsageSnapshot } from "./types.ts";

type UsageFetcher = {
  fetchUsage(): Promise<UsageSnapshot>;
};

export class UsageStore {
  readonly #client: UsageFetcher;
  readonly #now: () => Date;
  #lastSuccess: UsageSnapshot | null = null;

  constructor(client: UsageFetcher, now: () => Date = () => new Date()) {
    this.#client = client;
    this.#now = now;
  }

  async refresh(): Promise<UsageState> {
    try {
      const snapshot = await this.#client.fetchUsage();
      this.#lastSuccess = snapshot;
      return snapshot;
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Unknown usage error.",
        fetchedAt: this.#now(),
        previous: this.#lastSuccess,
      };
    }
  }
}
