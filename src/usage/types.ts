export type UsageWindowKind = "fiveHour" | "weekly";

export type UsageWindow = {
  readonly kind: UsageWindowKind;
  readonly percentLeft: number;
  readonly resetAt: Date | null;
};

export type UsageLimit = {
  readonly fiveHour: UsageWindow | null;
  readonly rateLimited: boolean;
  readonly weekly: UsageWindow | null;
};

export type UsageSnapshot = {
  readonly fetchedAt: Date;
  readonly fiveHour: UsageWindow | null;
  readonly rateLimited: boolean;
  readonly spark: UsageLimit | null;
  readonly weekly: UsageWindow | null;
};

export type UsageFailure = {
  readonly error: string;
  readonly fetchedAt: Date;
  readonly previous: UsageSnapshot | null;
};

export type UsageState = UsageSnapshot | UsageFailure;

export type CodexAuth = {
  readonly accessToken: string;
  readonly accountId: string;
};
