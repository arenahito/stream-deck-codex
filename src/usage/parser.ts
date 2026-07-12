import type { UsageLimit, UsageSnapshot, UsageWindow, UsageWindowKind } from "./types.ts";

const FIVE_HOUR_SECONDS = 6 * 60 * 60;
const WEEKLY_SECONDS = 6 * 24 * 60 * 60;

export const parseUsageResponse = (body: unknown, fetchedAt = new Date()): UsageSnapshot => {
  const response = asRecord(body);

  if (!response) {
    throw new Error("Usage response is not an object.");
  }

  const root = firstRecord(response, "rate_limits", "rate_limit") ?? response;
  const usage = parseUsageLimit(root);

  if (!usage) {
    throw new Error("Usage response does not contain a supported usage limit.");
  }

  return {
    fetchedAt,
    ...usage,
    spark: parseSparkUsageLimit(response),
  };
};

const parseUsageLimit = (root: Record<string, unknown>): UsageLimit | null => {
  const fiveHour =
    parseNamedWindow(root, "fiveHour", [
      "five_hour",
      "five_hour_limit",
      "five_hour_rate_limit",
      "primary",
    ]) ??
    inferWindow(root, "fiveHour") ??
    parseWindowWithoutDurationMismatch("fiveHour", root.primary_window);
  const weekly =
    parseNamedWindow(root, "weekly", [
      "weekly",
      "weekly_limit",
      "weekly_rate_limit",
      "secondary",
    ]) ??
    inferWindow(root, "weekly") ??
    parseWindowWithoutDurationMismatch("weekly", root.secondary_window);

  if (!fiveHour && !weekly) {
    return null;
  }

  return {
    fiveHour,
    rateLimited:
      readBoolean(
        root,
        "rate_limited",
        "rateLimitReached",
        "rate_limit_reached",
        "limit_reached",
      ) ?? false,
    weekly,
  };
};

const parseWindowWithoutDurationMismatch = (
  kind: UsageWindowKind,
  value: unknown,
): UsageWindow | null => {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const seconds = readNumber(
    record,
    "limit_window_seconds",
    "window_seconds",
    "windowSeconds",
    "window",
  );
  if (seconds !== null) {
    if (kind === "fiveHour" && seconds > FIVE_HOUR_SECONDS) {
      return null;
    }
    if (kind === "weekly" && seconds < WEEKLY_SECONDS) {
      return null;
    }
  }

  return parseWindow(kind, record);
};

const parseSparkUsageLimit = (response: Record<string, unknown>): UsageLimit | null => {
  const limits = asArray(response.additional_rate_limits)
    .map(asRecord)
    .filter((limit): limit is Record<string, unknown> => limit !== null)
    .filter(isSparkLimit)
    .sort(compareSparkLimits);
  const selected = limits[0];
  if (!selected) {
    return null;
  }

  const rateLimit = firstRecord(selected, "rate_limit") ?? selected;
  return parseUsageLimit(rateLimit);
};

const parseNamedWindow = (
  root: Record<string, unknown>,
  kind: UsageWindowKind,
  keys: readonly string[],
): UsageWindow | null => {
  for (const key of keys) {
    const parsed = parseWindow(kind, root[key]);
    if (parsed) {
      return parsed;
    }
  }

  return null;
};

const inferWindow = (root: Record<string, unknown>, kind: UsageWindowKind): UsageWindow | null => {
  for (const value of Object.values(root)) {
    const record = asRecord(value);
    if (!record) {
      continue;
    }

    const seconds = readNumber(
      record,
      "limit_window_seconds",
      "window_seconds",
      "windowSeconds",
      "window",
    );
    if (kind === "fiveHour" && seconds !== null && seconds <= FIVE_HOUR_SECONDS) {
      return parseWindow(kind, record);
    }
    if (kind === "weekly" && seconds !== null && seconds >= WEEKLY_SECONDS) {
      return parseWindow(kind, record);
    }
  }

  return null;
};

const parseWindow = (kind: UsageWindowKind, value: unknown): UsageWindow | null => {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const percentLeft =
    readNumber(record, "percent_left", "remaining_percent", "remainingPercentage", "percentLeft") ??
    derivePercentLeft(record);

  if (percentLeft === null) {
    return null;
  }

  return {
    kind,
    percentLeft: clampPercent(percentLeft),
    resetAt: readDate(record, "reset_at", "resetAt", "resets_at", "resetTime"),
  };
};

const isSparkLimit = (limit: Record<string, unknown>): boolean => {
  const name = limit.limit_name;
  return typeof name === "string" && /spark/i.test(name);
};

const compareSparkLimits = (
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): number => {
  const leftVersion = versionOf(left.limit_name as string);
  const rightVersion = versionOf(right.limit_name as string);
  if (leftVersion && !rightVersion) {
    return -1;
  }
  if (!leftVersion && rightVersion) {
    return 1;
  }
  if (!leftVersion || !rightVersion) {
    return 0;
  }
  return compareVersions(rightVersion, leftVersion);
};

const versionOf = (name: string): readonly number[] | null => {
  const version = /\bGPT-(\d+(?:\.\d+)*)\b/i.exec(name)?.[1];
  return version ? version.split(".").map(Number).concat([0, 0, 0, 0]).slice(0, 4) : null;
};

const compareVersions = (left: readonly number[], right: readonly number[]): number => {
  for (let index = 0; index < left.length; index += 1) {
    const diff = left[index] - right[index];
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
};

const derivePercentLeft = (record: Record<string, unknown>): number | null => {
  const remaining = readNumber(record, "remaining", "remaining_amount", "remainingAmount");
  const limit = readNumber(record, "limit", "quota", "total", "max");

  if (remaining !== null && limit !== null && limit > 0) {
    return (remaining / limit) * 100;
  }

  const usedPercent = readNumber(record, "used_percent", "usage_percent", "usedPercentage");
  return usedPercent === null ? null : 100 - usedPercent;
};

const readBoolean = (
  record: Record<string, unknown>,
  ...keys: readonly string[]
): boolean | null => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "boolean") {
      return value;
    }
  }

  return null;
};

const readNumber = (record: Record<string, unknown>, ...keys: readonly string[]): number | null => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return null;
};

const readDate = (record: Record<string, unknown>, ...keys: readonly string[]): Date | null => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return new Date(value < 10_000_000_000 ? value * 1000 : value);
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
  }

  return null;
};

const clampPercent = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

const firstRecord = (
  record: Record<string, unknown>,
  ...keys: readonly string[]
): Record<string, unknown> | null => {
  for (const key of keys) {
    const child = asRecord(record[key]);
    if (child) {
      return child;
    }
  }

  return null;
};

const asArray = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
