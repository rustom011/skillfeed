import type { GoalPeriodType } from "@/types/database";

/**
 * Format a Date object into YYYY-MM-DD in the user's/local timezone.
 */
export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateString(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Parse YYYY-MM-DD safely as a UTC midnight Date so date arithmetic
 * never drifts across DST boundaries.
 */
export function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateString(dateStr: string, days: number): string {
  const dt = parseDateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateUTC(dt);
}

export function formatPrettyDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const dt = parseDateUTC(dateStr);
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getGoalDateWindow(
  periodType: GoalPeriodType,
  todayStr: string,
  customStart?: string,
  customEnd?: string
): { start_date: string; end_date: string } {
  const today = parseDateUTC(todayStr);

  if (periodType === "daily") {
    return { start_date: todayStr, end_date: todayStr };
  }

  if (periodType === "weekly") {
    const dayOfWeek = today.getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(today);
    start.setUTCDate(today.getUTCDate() + diffToMonday);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 6);
    return {
      start_date: formatDateUTC(start),
      end_date: formatDateUTC(end),
    };
  }

  if (periodType === "monthly") {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
    return {
      start_date: formatDateUTC(start),
      end_date: formatDateUTC(end),
    };
  }

  const startDate = isValidDateString(customStart) ? customStart : todayStr;
  const endDate =
    isValidDateString(customEnd) && customEnd >= startDate ? customEnd : startDate;
  return { start_date: startDate, end_date: endDate };
}

/**
 * Computes active days, current streak, and longest streak from a set of
 * YYYY-MM-DD strings with count > 0.
 *
 * Current streak stays alive if the user was active today OR yesterday
 * (so they still have today to keep their streak going).
 */
export function computeStreaks(
  activeDatesInput: string[],
  todayStr: string
): {
  totalActiveDays: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
} {
  const uniqueDates = Array.from(new Set(activeDatesInput.filter(isValidDateString))).sort();
  if (uniqueDates.length === 0) {
    return {
      totalActiveDays: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
    };
  }

  const lastActiveDate = uniqueDates[uniqueDates.length - 1];
  const dateSet = new Set(uniqueDates);

  // Longest streak
  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prevPlusOne = shiftDateString(uniqueDates[i - 1], 1);
    if (uniqueDates[i] === prevPlusOne) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  // Current streak (anchored at today if active today, else yesterday if active yesterday)
  let currentStreak = 0;
  let cursor = dateSet.has(todayStr)
    ? todayStr
    : dateSet.has(shiftDateString(todayStr, -1))
      ? shiftDateString(todayStr, -1)
      : null;

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateString(cursor, -1);
  }

  return {
    totalActiveDays: uniqueDates.length,
    currentStreak,
    longestStreak,
    lastActiveDate,
  };
}
