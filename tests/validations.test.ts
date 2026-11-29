import { describe, expect, it } from "vitest";
import {
  expenseRecordSchema,
  leaveApplicationSchema,
  manualAttendanceSchema,
  registerSchema,
  travelRecordSchema,
} from "@/lib/validations/schemas";

describe("Validation Schemas", () => {
  it("enforces strong password and matching confirmation on registration", () => {
    const bad = registerSchema.safeParse({
      fullName: "Aarav",
      email: "aarav@company.com",
      password: "weak",
      confirmPassword: "weak",
    });
    expect(bad.success).toBe(false);

    const good = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@company.com",
      password: "Password1",
      confirmPassword: "Password1",
    });
    expect(good.success).toBe(true);
  });

  it("rejects leave application when end date is before start date", () => {
    const res = leaveApplicationSchema.safeParse({
      leaveType: "CASUAL",
      fromDate: "2026-11-15",
      toDate: "2026-11-12",
      durationType: "FULL_DAY",
      reason: "Personal work",
    });
    expect(res.success).toBe(false);
  });

  it("rejects negative travel distance and non-positive expense amounts", () => {
    const badTravel = travelRecordSchema.safeParse({
      travelDate: "2026-11-15",
      startingLocation: "Office",
      destination: "Site",
      travelPurpose: "Visit",
      travelMode: "FOUR_WHEELER",
      distanceKm: -10,
    });
    expect(badTravel.success).toBe(false);

    const badExpense = expenseRecordSchema.safeParse({
      expenseDate: "2026-11-15",
      category: "FUEL",
      amount: 0,
      description: "Petrol",
      paymentMethod: "UPI",
    });
    expect(badExpense.success).toBe(false);
  });

  it("validates manual attendance entry", () => {
    const res = manualAttendanceSchema.safeParse({
      attendanceDate: "2026-11-15",
      status: "WORK_FROM_HOME",
      checkInTime: "09:30",
      checkOutTime: "18:30",
      breakMinutes: 30,
    });
    expect(res.success).toBe(true);
  });
});
