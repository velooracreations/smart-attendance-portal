import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parseISO,
  startOfMonth,
} from "date-fns";

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

/**
 * Returns the current date string (YYYY-MM-DD) in Asia/Kolkata (IST).
 */
export function getTodayISTDate(now: Date = new Date()): string {
  return formatInTimeZone(now, DEFAULT_TIMEZONE, "yyyy-MM-dd");
}

/**
 * Returns current Date object shifted into IST wall-clock components.
 */
export function getNowIST(now: Date = new Date()): Date {
  return toZonedTime(now, DEFAULT_TIMEZONE);
}

/**
 * Formats a UTC ISO string or Date in IST using a date-fns pattern.
 */
export function formatIST(
  dateInput: string | Date | null | undefined,
  pattern = "dd MMM yyyy, hh:mm a"
): string {
  if (!dateInput) return "—";
  const dateObj = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(dateObj.getTime())) return "—";
  return formatInTimeZone(dateObj, DEFAULT_TIMEZONE, pattern);
}

/**
 * Formats just the IST time (e.g., 09:32 AM).
 */
export function formatISTTime(dateInput: string | Date | null | undefined): string {
  return formatIST(dateInput, "hh:mm a");
}

/**
 * Formats an IST YYYY-MM-DD date string nicely (e.g., 29 Nov 2026).
 */
export function formatISTDateLabel(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const parsed = parseISO(dateStr);
    return format(parsed, "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

/**
 * Returns day name (Monday, Tuesday, ...) for an IST YYYY-MM-DD date string.
 */
export function getISTDayName(dateStr: string): string {
  const parsed = parseISO(dateStr);
  return format(parsed, "EEEE");
}

/**
 * Returns JS day-of-week index (0 = Sunday .. 6 = Saturday) for an IST date string.
 */
export function getISTDayOfWeek(dateStr: string): number {
  return getDay(parseISO(dateStr));
}

/**
 * Converts an IST wall-clock date (YYYY-MM-DD) + time (HH:mm or HH:mm:ss) into a UTC Date.
 */
export function istDateTimeToUTC(dateStr: string, timeStr: string): Date {
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  return fromZonedTime(`${dateStr}T${normalizedTime}`, DEFAULT_TIMEZONE);
}

/**
 * Returns an array of YYYY-MM-DD strings for every day in the given year & 1-based month.
 */
export function getMonthDatesIST(year: number, month: number): string[] {
  const firstDay = startOfMonth(new Date(year, month - 1, 1));
  const lastDay = endOfMonth(firstDay);
  return eachDayOfInterval({ start: firstDay, end: lastDay }).map((d) =>
    format(d, "yyyy-MM-dd")
  );
}

/**
 * Returns an array of YYYY-MM-DD strings for every day in a custom date range
 * (both endpoints inclusive). Used for custom attendance cycles.
 */
export function getDatesInRangeIST(startDate: string, endDate: string): string[] {
  try {
    return eachDayOfInterval({
      start: parseISO(startDate),
      end: parseISO(endDate),
    }).map((d) => format(d, "yyyy-MM-dd"));
  } catch {
    return [];
  }
}

/**
 * Returns current { year, month } (month 1-12) in IST.
 */
export function getCurrentMonthYearIST(now: Date = new Date()): {
  year: number;
  month: number;
} {
  const year = Number(formatInTimeZone(now, DEFAULT_TIMEZONE, "yyyy"));
  const month = Number(formatInTimeZone(now, DEFAULT_TIMEZONE, "MM"));
  return { year, month };
}
