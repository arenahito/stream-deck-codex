import type { UsageSnapshot, UsageWindow, UsageWindowKind } from "./types.ts";

const FIVE_HOUR_SECONDS = 6 * 60 * 60;
const WEEKLY_SECONDS = 6 * 24 * 60 * 60;

export const parseUsageResponse = (body: unknown, fetchedAt = new Date()): UsageSnapshot => {
  const root = firstRecord(body, "rate_limits", "rate_limit") ?? asRecord(body);

  if (!root) {
    throw new Error("Usage response is not an object.");
  }

  const fiveHour =
    parseNamedWindow(root, "fiveHour", [
      "five_hour",
      "five_hour_limit",
      "five_hour_rate_limit",
      "primary",
      "primary_window",
    ]) ?? inferWindow(root, "fiveHour");
  const weekly =
    parseNamedWindow(root, "weekly", [
      "weekly",
      "weekly_limit",
      "weekly_rate_limit",
      "secondary",
      "secondary_window",
    ]) ?? inferWindow(root, "weekly");

  if (!fiveHour || !weekly) {
    throw new Error("Usage response does not contain both five-hour and weekly limits.");
  }

  return {
    fetchedAt,
    fiveHour,
    rateLimited:
      readBoolean(root, "rate_limited", "rateLimitReached", "rate_limit_reached") ?? false,
    weekly,
  };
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

    const seconds = readNumber(record, "window_seconds", "windowSeconds", "window");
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
  value: unknown,
  ...keys: readonly string[]
): Record<string, unknown> | null => {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  for (const key of keys) {
    const child = asRecord(record[key]);
    if (child) {
      return child;
    }
  }

  return null;
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
