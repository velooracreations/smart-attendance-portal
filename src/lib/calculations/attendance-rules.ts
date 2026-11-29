import { differenceInMinutes } from "date-fns";
import type { AttendancePolicy, AttendanceStatus } from "@/types/portal";
import { istDateTimeToUTC } from "./ist-time";

export interface EvaluatedAttendanceMetrics {
  totalWorkingMinutes: number;
  lateArrivalMinutes: number;
  earlyDepartureMinutes: number;
  isLate: boolean;
  isEarlyDeparture: boolean;
  suggestedStatus: AttendanceStatus;
  overtimeMinutes: number;
}

/**
 * Evaluates late arrival, early departure, net working minutes, and suggested status
 * using the configured AttendancePolicy in Asia/Kolkata (IST).
 *
 * Important rule: Does NOT blindly mark short days as ABSENT if the day is
 * governed by approved leave, holidays, or weekly offs, and does NOT trigger
 * late/early penalties on off-days or approved leaves.
 */
export function evaluateAttendanceMetrics(params: {
  attendanceDate: string; // YYYY-MM-DD in IST
  checkInAt: Date | string | null;
  checkOutAt: Date | string | null;
  breakMinutes?: number;
  totalSessionMinutes?: number;
  policy: AttendancePolicy;
  protectedStatus?: AttendanceStatus | null; // e.g., HOLIDAY, WEEKLY_OFF, PAID_LEAVE, UNPAID_LEAVE
}): EvaluatedAttendanceMetrics {
  const {
    attendanceDate,
    checkInAt,
    checkOutAt,
    breakMinutes = 0,
    totalSessionMinutes,
    policy,
    protectedStatus,
  } = params;

  const checkInDate = checkInAt ? new Date(checkInAt) : null;
  const checkOutDate = checkOutAt ? new Date(checkOutAt) : null;

  let grossMinutes = 0;
  if (typeof totalSessionMinutes === "number") {
    grossMinutes = Math.max(0, totalSessionMinutes);
  } else if (checkInDate && checkOutDate) {
    grossMinutes = Math.max(0, differenceInMinutes(checkOutDate, checkInDate));
  }

  const totalWorkingMinutes = Math.max(0, grossMinutes - Math.max(0, breakMinutes));
  const requiredMinutes = Math.round(policy.required_daily_hours * 60);
  const overtimeMinutes =
    policy.overtime_enabled && totalWorkingMinutes > requiredMinutes
      ? totalWorkingMinutes - requiredMinutes
      : 0;

  // Protected off-day / leave statuses never incur late/early penalties or absent overrides
  if (
    protectedStatus &&
    ["HOLIDAY", "WEEKLY_OFF", "PAID_LEAVE", "UNPAID_LEAVE"].includes(protectedStatus)
  ) {
    return {
      totalWorkingMinutes,
      lateArrivalMinutes: 0,
      earlyDepartureMinutes: 0,
      isLate: false,
      isEarlyDeparture: false,
      suggestedStatus: protectedStatus,
      overtimeMinutes,
    };
  }

  // Office start + grace period in IST -> UTC
  const officeStartUTC = istDateTimeToUTC(attendanceDate, policy.office_start_time);
  const officeCloseUTC = istDateTimeToUTC(attendanceDate, policy.office_close_time);

  let lateArrivalMinutes = 0;
  let isLate = false;

  if (checkInDate) {
    const minutesAfterStart = differenceInMinutes(checkInDate, officeStartUTC);
    if (minutesAfterStart > policy.grace_period_minutes) {
      lateArrivalMinutes = minutesAfterStart;
      isLate = true;
    }
  }

  let earlyDepartureMinutes = 0;
  let isEarlyDeparture = false;

  if (checkOutDate) {
    const minutesBeforeClose = differenceInMinutes(officeCloseUTC, checkOutDate);
    if (minutesBeforeClose > policy.early_departure_threshold_minutes) {
      earlyDepartureMinutes = minutesBeforeClose;
      isEarlyDeparture = true;
    }
  }

  let suggestedStatus: AttendanceStatus = "PRESENT";
  if (checkInDate && checkOutDate) {
    const workedHours = totalWorkingMinutes / 60;
    if (workedHours >= policy.min_full_day_hours) {
      suggestedStatus = "PRESENT";
    } else if (workedHours >= policy.min_half_day_hours) {
      suggestedStatus = "HALF_DAY";
    } else if (workedHours > 0) {
      suggestedStatus = "HALF_DAY";
    }
  }

  return {
    totalWorkingMinutes,
    lateArrivalMinutes,
    earlyDepartureMinutes,
    isLate,
    isEarlyDeparture,
    suggestedStatus,
    overtimeMinutes,
  };
}
