import { describe, expect, it } from "vitest";
import { calculateMonthlyAttendance } from "@/lib/calculations/monthly-engine";
import { evaluateAttendanceMetrics } from "@/lib/calculations/attendance-rules";
import { istDateTimeToUTC, getTodayISTDate } from "@/lib/calculations/ist-time";
import { DEFAULT_POLICY_FALLBACK } from "@/lib/security/rbac";
import type {
  AttendanceRecord,
  HolidayRecord,
  LeaveApplication,
  SiteVisit,
  TravelRecord,
  ExpenseRecord,
} from "@/types/portal";

const baseRecord = (
  date: string,
  status: AttendanceRecord["status"],
  mins = 480,
  isLate = false,
  isEarly = false
): AttendanceRecord => ({
  id: `rec-${date}`,
  user_id: "user-1",
  attendance_date: date,
  status,
  check_in_at: null,
  check_out_at: null,
  total_working_minutes: mins,
  break_minutes: 0,
  late_arrival_minutes: isLate ? 20 : 0,
  early_departure_minutes: isEarly ? 25 : 0,
  is_late: isLate,
  is_early_departure: isEarly,
  entry_type: "AUTOMATIC",
  location_text: null,
  remarks: null,
  correction_reason: null,
  correction_status: "NONE",
  corrected_by: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
});

describe("IST Time & Attendance Rules", () => {
  it("evaluates late arrival after grace period in IST", () => {
    const checkIn = istDateTimeToUTC("2026-11-10", "09:50"); // 20m after 09:30 (grace 15m)
    const checkOut = istDateTimeToUTC("2026-11-10", "18:30");

    const metrics = evaluateAttendanceMetrics({
      attendanceDate: "2026-11-10",
      checkInAt: checkIn,
      checkOutAt: checkOut,
      policy: DEFAULT_POLICY_FALLBACK,
    });

    expect(metrics.isLate).toBe(true);
    expect(metrics.lateArrivalMinutes).toBe(20);
    expect(metrics.isEarlyDeparture).toBe(false);
    expect(metrics.totalWorkingMinutes).toBe(520);
    expect(metrics.suggestedStatus).toBe("PRESENT");
  });

  it("evaluates half day and early departure without marking absent", () => {
    const checkIn = istDateTimeToUTC("2026-11-10", "09:35"); // within 15m grace
    const checkOut = istDateTimeToUTC("2026-11-10", "14:00"); // 4h 25m worked

    const metrics = evaluateAttendanceMetrics({
      attendanceDate: "2026-11-10",
      checkInAt: checkIn,
      checkOutAt: checkOut,
      policy: DEFAULT_POLICY_FALLBACK,
    });

    expect(metrics.isLate).toBe(false);
    expect(metrics.isEarlyDeparture).toBe(true);
    expect(metrics.suggestedStatus).toBe("HALF_DAY");
  });

  it("does not override protected Holiday status on short working day", () => {
    const checkIn = istDateTimeToUTC("2026-11-10", "10:00");
    const checkOut = istDateTimeToUTC("2026-11-10", "12:00");

    const metrics = evaluateAttendanceMetrics({
      attendanceDate: "2026-11-10",
      checkInAt: checkIn,
      checkOutAt: checkOut,
      policy: DEFAULT_POLICY_FALLBACK,
      protectedStatus: "HOLIDAY",
    });

    expect(metrics.suggestedStatus).toBe("HOLIDAY");
    expect(metrics.isLate).toBe(false);
    expect(metrics.isEarlyDeparture).toBe(false);
    expect(metrics.lateArrivalMinutes).toBe(0);
    expect(metrics.earlyDepartureMinutes).toBe(0);
  });

  it("prioritizes holidays, weekly offs, and approved leaves over stale absent or stray site visit records", () => {
    const records: AttendanceRecord[] = [
      baseRecord("2026-11-08", "SITE_VISIT", 120), // Sunday weekly off
      baseRecord("2026-11-09", "SITE_VISIT", 120), // Holiday
      baseRecord("2026-11-10", "ABSENT", 0), // Covered by approved paid leave
    ];
    const holidays: HolidayRecord[] = [
      {
        id: "h-nov9",
        holiday_name: "Foundation Day",
        holiday_date: "2026-11-09",
        holiday_type: "COMPANY",
        description: null,
        is_org_wide: true,
        applicable_user_id: null,
        created_by: null,
        created_at: "",
        updated_at: "",
      },
    ];
    const leaves: LeaveApplication[] = [
      {
        id: "l-nov10",
        user_id: "user-1",
        leave_type: "PAID",
        from_date: "2026-11-10",
        to_date: "2026-11-10",
        duration_type: "FULL_DAY",
        total_days: 1,
        reason: "Approved leave",
        attachment_path: null,
        applied_at: "",
        status: "APPROVED",
        reviewed_by: null,
        reviewed_at: null,
        review_remarks: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const summary = calculateMonthlyAttendance({
      year: 2026,
      month: 11,
      records,
      holidays,
      leaves,
      siteVisits: [],
      travelRecords: [],
      expenses: [],
      policy: DEFAULT_POLICY_FALLBACK,
      orgSettings: { weekly_off_days: [0] },
      todayIST: "2026-11-29",
    });

    expect(summary.weeklyOffs).toBe(5);
    expect(summary.holidays).toBe(1);
    expect(summary.paidLeaves).toBe(1);
    expect(summary.absentDays).toBe(0);
    expect(summary.presentDays).toBe(0);
  });

  it("converts UTC timestamp to IST date across midnight boundary", () => {
    // 2026-11-10T19:00:00Z is 2026-11-11 00:30 IST
    const istDate = getTodayISTDate(new Date("2026-11-10T19:00:00Z"));
    expect(istDate).toBe("2026-11-11");
  });
});

describe("Monthly Attendance Calculation Engine", () => {
  it("calculates attendance % and physical presence % accurately without double-counting", () => {
    // November 2026 has 30 days, 5 Sundays (1, 8, 15, 22, 29)
    const records: AttendanceRecord[] = [
      baseRecord("2026-11-02", "PRESENT", 500, true, false),
      baseRecord("2026-11-03", "PRESENT", 480),
      baseRecord("2026-11-04", "HALF_DAY", 260, false, true),
      baseRecord("2026-11-05", "SITE_VISIT", 490),
      baseRecord("2026-11-06", "WORK_FROM_HOME", 480),
      baseRecord("2026-11-07", "ABSENT", 0),
    ];

    const holidays: HolidayRecord[] = [
      {
        id: "h-1",
        holiday_name: "Festival Holiday",
        holiday_date: "2026-11-09",
        holiday_type: "FESTIVAL",
        description: null,
        is_org_wide: true,
        applicable_user_id: null,
        created_by: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const leaves: LeaveApplication[] = [
      {
        id: "l-1",
        user_id: "user-1",
        leave_type: "PAID",
        from_date: "2026-11-10",
        to_date: "2026-11-10",
        duration_type: "FULL_DAY",
        total_days: 1,
        reason: "Family event",
        attachment_path: null,
        applied_at: "",
        status: "APPROVED",
        reviewed_by: null,
        reviewed_at: null,
        review_remarks: null,
        created_at: "",
        updated_at: "",
      },
      {
        id: "l-pending",
        user_id: "user-1",
        leave_type: "PAID",
        from_date: "2026-11-11",
        to_date: "2026-11-12",
        duration_type: "FULL_DAY",
        total_days: 2,
        reason: "Pending leave should NOT count",
        attachment_path: null,
        applied_at: "",
        status: "PENDING",
        reviewed_by: null,
        reviewed_at: null,
        review_remarks: null,
        created_at: "",
        updated_at: "",
      },
    ];

    // Multiple site visits on the same date should not inflate present days
    const siteVisits: SiteVisit[] = [
      {
        id: "sv-1",
        user_id: "user-1",
        attendance_record_id: "rec-2026-11-05",
        visit_date: "2026-11-05",
        client_name: "Client A",
        company_name: "Comp A",
        site_location: "Mumbai",
        address: "Addr A",
        latitude: null,
        longitude: null,
        contact_person: null,
        contact_number: null,
        visit_purpose: "Audit",
        check_in_at: null,
        check_out_at: null,
        visit_duration_minutes: 120,
        visit_status: "COMPLETED",
        remarks: null,
        attachment_paths: [],
        created_at: "",
        updated_at: "",
      },
      {
        id: "sv-2",
        user_id: "user-1",
        attendance_record_id: "rec-2026-11-05",
        visit_date: "2026-11-05",
        client_name: "Client B",
        company_name: "Comp B",
        site_location: "Navi Mumbai",
        address: "Addr B",
        latitude: null,
        longitude: null,
        contact_person: null,
        contact_number: null,
        visit_purpose: "Demo",
        check_in_at: null,
        check_out_at: null,
        visit_duration_minutes: 90,
        visit_status: "COMPLETED",
        remarks: null,
        attachment_paths: [],
        created_at: "",
        updated_at: "",
      },
    ];

    const travelRecords: TravelRecord[] = [
      {
        id: "tr-1",
        user_id: "user-1",
        site_visit_id: "sv-1",
        travel_date: "2026-11-05",
        starting_location: "Office",
        starting_lat: null,
        starting_lng: null,
        destination: "Mumbai Site",
        destination_lat: null,
        destination_lng: null,
        travel_purpose: "Visit",
        travel_mode: "FOUR_WHEELER",
        departure_time: null,
        arrival_time: null,
        distance_km: 42.5,
        distance_source: "MANUAL",
        client_company_name: null,
        remarks: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const expenses: ExpenseRecord[] = [
      {
        id: "ex-1",
        user_id: "user-1",
        travel_record_id: "tr-1",
        expense_date: "2026-11-05",
        category: "FUEL",
        amount: 600,
        description: "Fuel",
        receipt_path: null,
        payment_method: "UPI",
        approval_status: "APPROVED",
        reviewed_by: null,
        reviewed_at: null,
        review_remarks: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const summary = calculateMonthlyAttendance({
      year: 2026,
      month: 11,
      records,
      holidays,
      leaves,
      siteVisits,
      travelRecords,
      expenses,
      policy: DEFAULT_POLICY_FALLBACK,
      orgSettings: { weekly_off_days: [0] },
      todayIST: "2026-11-29",
    });

    expect(summary.totalCalendarDays).toBe(30);
    expect(summary.weeklyOffs).toBe(5);
    expect(summary.holidays).toBe(1);
    expect(summary.totalScheduledWorkingDays).toBe(24);
    expect(summary.presentDays).toBe(4); // 2 PRESENT + 1 SITE_VISIT + 1 WFH
    expect(summary.halfDays).toBe(1);
    expect(summary.paidLeaves).toBe(1); // pending leave excluded
    expect(summary.absentDays).toBe(1);
    expect(summary.presentUnits).toBe(4.5);
    expect(summary.paidLeaveUnits).toBe(1);
    expect(summary.attendancePercentage).toBe(22.92); // (5.5 / 24) * 100
    expect(summary.physicalPresencePercentage).toBe(18.75); // (4.5 / 24) * 100
    expect(summary.totalSiteVisits).toBe(2);
    expect(summary.totalTravelDays).toBe(1);
    expect(summary.totalTravelDistanceKm).toBe(42.5);
    expect(summary.approvedExpensesAmount).toBe(600);
  });
});
