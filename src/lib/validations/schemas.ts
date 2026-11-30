import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Include at least one uppercase letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Include at least one uppercase letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const attendanceStatusEnum = z.enum([
  "PRESENT",
  "ABSENT",
  "HALF_DAY",
  "PAID_LEAVE",
  "UNPAID_LEAVE",
  "HOLIDAY",
  "WEEKLY_OFF",
  "SITE_VISIT",
  "WORK_FROM_HOME",
]);

export const manualAttendanceSchema = z.object({
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  status: attendanceStatusEnum,
  checkInTime: z.string().optional().nullable(), // HH:mm
  checkOutTime: z.string().optional().nullable(), // HH:mm
  breakMinutes: z.coerce.number().int().min(0).max(480).default(0),
  locationText: z.string().trim().max(200).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
  correctionReason: z.string().trim().max(500).optional().nullable(),
});

export const leaveApplicationSchema = z
  .object({
    leaveType: z.enum([
      "CASUAL",
      "SICK",
      "PAID",
      "UNPAID",
      "EMERGENCY",
      "HALF_DAY",
      "SHORT_LEAVE",
      "EARLY_LEAVE",
    ]),
    fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select start date"),
    toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select end date"),
    durationType: z
      .enum(["FULL_DAY", "HALF_DAY", "SHORT_LEAVE", "HOURLY"])
      .default("FULL_DAY"),
    reason: z.string().trim().min(3, "Provide a clear reason (min 3 characters)").max(1000),
    attachmentPath: z.string().optional().nullable(),
  })
  .refine((d) => d.toDate >= d.fromDate, {
    message: "End date cannot be before start date",
    path: ["toDate"],
  });

export const holidaySchema = z.object({
  holidayName: z.string().trim().min(2, "Holiday name is required").max(120),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select holiday date"),
  holidayType: z.enum(["NATIONAL", "PUBLIC", "FESTIVAL", "COMPANY", "PERSONAL"]),
  description: z.string().trim().max(500).optional().nullable(),
  isOrgWide: z.boolean().default(false),
});

export const siteVisitSchema = z.object({
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select visit date"),
  clientName: z.string().trim().min(2, "Client name is required").max(120),
  companyName: z.string().trim().min(2, "Company name is required").max(120),
  siteLocation: z.string().trim().min(2, "Site location is required").max(200),
  address: z.string().trim().min(3, "Address is required").max(400),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  contactPerson: z.string().trim().max(120).optional().nullable(),
  contactNumber: z.string().trim().max(30).optional().nullable(),
  visitPurpose: z.string().trim().min(3, "Visit purpose is required").max(500),
  checkInTime: z.string().optional().nullable(),
  checkOutTime: z.string().optional().nullable(),
  visitStatus: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).default("COMPLETED"),
  remarks: z.string().trim().max(500).optional().nullable(),
  attachmentPaths: z.array(z.string()).default([]),
});

export const travelRecordSchema = z.object({
  travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select travel date"),
  startingLocation: z.string().trim().min(2, "Starting location is required").max(200),
  startingLat: z.coerce.number().optional().nullable(),
  startingLng: z.coerce.number().optional().nullable(),
  destination: z.string().trim().min(2, "Destination is required").max(200),
  destinationLat: z.coerce.number().optional().nullable(),
  destinationLng: z.coerce.number().optional().nullable(),
  travelPurpose: z.string().trim().min(3, "Travel purpose is required").max(400),
  travelMode: z.enum([
    "TWO_WHEELER",
    "FOUR_WHEELER",
    "PUBLIC_TRANSPORT",
    "TRAIN",
    "BUS",
    "FLIGHT",
    "OTHER",
  ]),
  departureTime: z.string().optional().nullable(),
  arrivalTime: z.string().optional().nullable(),
  distanceKm: z.coerce.number().min(0, "Distance cannot be negative").max(50000),
  distanceSource: z.enum(["MANUAL", "GOOGLE_MAPS"]).default("MANUAL"),
  clientCompanyName: z.string().trim().max(150).optional().nullable(),
  siteVisitId: z.string().uuid().optional().nullable().or(z.literal("")),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const expenseRecordSchema = z.object({
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select expense date"),
  category: z.enum([
    "FUEL",
    "FOOD",
    "ACCOMMODATION",
    "TRANSPORTATION",
    "PARKING",
    "TOLL",
    "OTHER",
  ]),
  amount: z.coerce.number().positive("Amount must be greater than 0").max(1000000),
  description: z.string().trim().min(3, "Description is required").max(500),
  travelRecordId: z.string().uuid().optional().nullable().or(z.literal("")),
  receiptPath: z.string().optional().nullable(),
  paymentMethod: z.enum([
    "CASH",
    "UPI",
    "CARD",
    "BANK_TRANSFER",
    "CORPORATE_CARD",
    "OTHER",
  ]),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  department: z.string().trim().max(100).optional().nullable(),
  designation: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(25).optional().nullable(),
});

export const orgSettingsSchema = z.object({
  organizationName: z.string().trim().min(2).max(150),
  organizationLogoUrl: z.string().trim().max(500).optional().nullable(),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).min(0).max(7),
  emailNotificationsEnabled: z.boolean(),
  allowUserPersonalHolidays: z.boolean(),
  allowUserAttendanceEdit: z.boolean(),
  siteVisitCountsAs: z.enum(["PRESENT", "SITE_VISIT"]),
});

export const attendancePolicySchema = z.object({
  officeStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  officeCloseTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  requiredDailyHours: z.coerce.number().min(1).max(24),
  gracePeriodMinutes: z.coerce.number().int().min(0).max(180),
  minFullDayHours: z.coerce.number().min(1).max(24),
  minHalfDayHours: z.coerce.number().min(0.5).max(12),
  earlyDepartureThresholdMinutes: z.coerce.number().int().min(0).max(180),
  overtimeEnabled: z.boolean(),
  presentUnit: z.coerce.number().min(0).max(2),
  halfDayUnit: z.coerce.number().min(0).max(1),
  paidLeaveUnit: z.coerce.number().min(0).max(2),
  unpaidLeaveUnit: z.coerce.number().min(0).max(2),
  wfhCountsAsPresent: z.boolean(),
  siteVisitCountsAsPresent: z.boolean(),
});
