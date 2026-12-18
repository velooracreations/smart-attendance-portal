/**
 * Attendance Cycle Calculator
 *
 * Supports two cycle types:
 * - CALENDAR: 1st → last day of the same calendar month (default)
 * - CUSTOM:   cycleStartDay of month N-1 → (cycleStartDay - 1) of month N
 *   e.g. cycleStartDay=26 → Oct 26 → Nov 25 | Nov 26 → Dec 25
 *
 * All returned dates are in "yyyy-MM-dd" format (IST date strings).
 */

import { format, getDaysInMonth } from "date-fns";

export type AttendanceCycleType = "CALENDAR" | "CUSTOM";

export interface AttendanceCycle {
  /** Display label e.g. "Nov 26 – Dec 25, 2026" */
  label: string;
  /** ISO date string yyyy-MM-dd — inclusive start of this cycle */
  startDate: string;
  /** ISO date string yyyy-MM-dd — inclusive end of this cycle */
  endDate: string;
  /** Year for grouping purposes (year of the end month) */
  year: number;
  /** Month for grouping purposes, 1-12 (the end month) */
  month: number;
}

const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Clamp cycleStartDay to 1-28 to avoid month-length edge cases. */
export function clampCycleStartDay(day: number): number {
  return Math.min(28, Math.max(1, Math.round(day)));
}

/**
 * Get the attendance cycle boundaries that contain a given reference date.
 *
 * @param referenceDate  The date to find the containing cycle for (defaults to today IST).
 * @param cycleType      "CALENDAR" | "CUSTOM"
 * @param cycleStartDay  For CUSTOM: the day-of-month the cycle begins (1-28). Ignored for CALENDAR.
 */
export function getAttendanceCycle(
  referenceDate: Date,
  cycleType: AttendanceCycleType = "CALENDAR",
  cycleStartDay = 1
): AttendanceCycle {
  if (cycleType === "CALENDAR") {
    // Standard: 1st → last day of the reference month
    const y = referenceDate.getFullYear();
    const m = referenceDate.getMonth(); // 0-indexed
    const startDate = `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const lastDay = getDaysInMonth(new Date(y, m));
    const endDate = `${y}-${String(m + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return {
      label: `${MONTH_SHORT[m]} 1 – ${MONTH_SHORT[m]} ${lastDay}, ${y}`,
      startDate,
      endDate,
      year: y,
      month: m + 1,
    };
  }

  // CUSTOM cycle
  const sd = clampCycleStartDay(cycleStartDay);
  const day = referenceDate.getDate();
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth(); // 0-indexed

  let cycleStartYear: number;
  let cycleStartMonth: number; // 0-indexed
  let cycleEndYear: number;
  let cycleEndMonth: number; // 0-indexed

  if (day >= sd) {
    // We're on or after the start day → cycle starts this month, ends next month
    cycleStartYear = y;
    cycleStartMonth = m;
    // End month is next month
    if (m === 11) {
      cycleEndYear = y + 1;
      cycleEndMonth = 0;
    } else {
      cycleEndYear = y;
      cycleEndMonth = m + 1;
    }
  } else {
    // We're before the start day → cycle started last month, ends this month
    if (m === 0) {
      cycleStartYear = y - 1;
      cycleStartMonth = 11;
    } else {
      cycleStartYear = y;
      cycleStartMonth = m - 1;
    }
    cycleEndYear = y;
    cycleEndMonth = m;
  }

  const startDate = `${cycleStartYear}-${String(cycleStartMonth + 1).padStart(2, "0")}-${String(sd).padStart(2, "0")}`;
  const endDay = sd - 1; // e.g. if startDay=26, endDay=25
  const endDate = `${cycleEndYear}-${String(cycleEndMonth + 1).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;

  const label = `${MONTH_SHORT[cycleStartMonth]} ${sd} – ${MONTH_SHORT[cycleEndMonth]} ${endDay}, ${cycleEndYear}`;

  return {
    label,
    startDate,
    endDate,
    year: cycleEndYear,
    month: cycleEndMonth + 1, // 1-indexed
  };
}

/**
 * Given a target end (year, month 1-12), returns the attendance cycle boundaries.
 * For CALENDAR or cycleStartDay <= 1, returns 1st → last day of (year, month).
 * For CUSTOM (e.g. cycleStartDay=26), returns (prevMonth 26) → (month 25).
 */
export function getCycleForEndMonth(
  year: number,
  month: number,
  cycleType: AttendanceCycleType = "CALENDAR",
  cycleStartDay = 1
): AttendanceCycle {
  if (cycleType !== "CUSTOM" || cycleStartDay <= 1) {
    return getAttendanceCycle(new Date(year, month - 1, 1), "CALENDAR", 1);
  }
  const sd = clampCycleStartDay(cycleStartDay);
  const endDay = sd - 1;
  return getAttendanceCycle(new Date(year, month - 1, endDay), "CUSTOM", sd);
}

/**
 * Get a list of recent cycles (up to `count`) going backwards from the
 * cycle that contains `referenceDate`. Useful for dropdowns / period selectors.
 */
export function getRecentCycles(
  referenceDate: Date,
  cycleType: AttendanceCycleType = "CALENDAR",
  cycleStartDay = 1,
  count = 6
): AttendanceCycle[] {
  const cycles: AttendanceCycle[] = [];
  let cursor = new Date(referenceDate);

  for (let i = 0; i < count; i++) {
    const cycle = getAttendanceCycle(cursor, cycleType, cycleStartDay);
    cycles.push(cycle);
    // Move cursor one day before the start of this cycle to get the previous one
    const prevStart = new Date(cycle.startDate);
    prevStart.setDate(prevStart.getDate() - 1);
    cursor = prevStart;
  }

  return cycles;
}

/**
 * Returns all dates (yyyy-MM-dd strings) that fall within the given cycle range.
 * Uses string comparison so no timezone issues.
 */
export function getDatesInCycle(cycle: AttendanceCycle): string[] {
  const dates: string[] = [];
  const start = new Date(cycle.startDate);
  const end = new Date(cycle.endDate);
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(format(cur, "yyyy-MM-dd"));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

/**
 * Human-readable description of the cycle configuration.
 */
export function describeCycle(
  cycleType: AttendanceCycleType,
  cycleStartDay: number
): string {
  if (cycleType === "CALENDAR") {
    return "1st to last day of each month";
  }
  const sd = clampCycleStartDay(cycleStartDay);
  const ed = sd - 1;
  return `${sd}th of previous month to ${ed}th of current month`;
}
