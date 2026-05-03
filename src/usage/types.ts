export type UsageWindowKind = "fiveHour" | "weekly";

export type UsageWindow = {
  readonly kind: UsageWindowKind;
  readonly percentLeft: number;
  readonly resetAt: Date | null;
};

export type UsageSnapshot = {
  readonly fetchedAt: Date;
  readonly fiveHour: UsageWindow;
  readonly rateLimited: boolean;
  readonly weekly: UsageWindow;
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
