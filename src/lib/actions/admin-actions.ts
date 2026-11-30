"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getActivePolicyAndOrgSettings,
  getApiAuthContext,
  invalidateBaselineSettingsCache,
} from "@/lib/security/rbac";
import { createInAppNotification, logAuditEvent } from "@/lib/security/audit";
import { evaluateAttendanceMetrics } from "@/lib/calculations/attendance-rules";
import { istDateTimeToUTC } from "@/lib/calculations/ist-time";
import {
  attendancePolicySchema,
  orgSettingsSchema,
} from "@/lib/validations/schemas";
import type { AttendanceStatus } from "@/types/portal";

async function assertAdminApi() {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };
  if (auth.profile.role !== "ADMIN") {
    return { ok: false as const, error: "Forbidden: Administrator access required." };
  }
  return auth;
}

export async function adminToggleUserActiveAction(
  targetUserId: string,
  isActive: boolean
) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  if (targetUserId === auth.userId && !isActive) {
    return { ok: false as const, error: "You cannot deactivate your own admin account." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", targetUserId);

  if (error) return { ok: false as const, error: error.message };

  await logAuditEvent({
    actorId: auth.userId,
    action: isActive ? "ACTIVATE_USER" : "DEACTIVATE_USER",
    entityType: "profiles",
    entityId: targetUserId,
    newData: { is_active: isActive },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/employees");
  return { ok: true as const };
}

export async function adminUpdateEmployeeIdAction(
  targetUserId: string,
  employeeId: string,
  department?: string,
  designation?: string
) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const cleanEmpId = employeeId.trim();
  if (!cleanEmpId) {
    return { ok: false as const, error: "Employee ID cannot be empty." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      employee_id: cleanEmpId,
      department: department?.trim() || null,
      designation: designation?.trim() || null,
    })
    .eq("id", targetUserId);

  if (error) return { ok: false as const, error: error.message };

  await logAuditEvent({
    actorId: auth.userId,
    action: "UPDATE_EMPLOYEE_META",
    entityType: "profiles",
    entityId: targetUserId,
    newData: { employee_id: cleanEmpId, department, designation },
  });

  revalidatePath("/admin/employees");
  return { ok: true as const };
}

export async function adminCreateEmployeeAction(params: {
  fullName: string;
  email: string;
  password: string;
  employeeId?: string;
  department?: string;
  designation?: string;
  role: "USER" | "ADMIN";
}) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false as const,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required on the server to register organization employees directly.",
    };
  }

  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();
  if (fullName.length < 2) {
    return { ok: false as const, error: "Full name must be at least 2 characters." };
  }
  if (!email.includes("@")) {
    return { ok: false as const, error: "Enter a valid work email address." };
  }
  if (params.password.length < 8) {
    return {
      ok: false as const,
      error: "Temporary password must be at least 8 characters.",
    };
  }

  const adminClient = createAdminClient();
  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email,
    password: params.password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (createErr || !created.user) {
    return {
      ok: false as const,
      error: createErr?.message ?? "Failed to create employee account.",
    };
  }

  const empId =
    params.employeeId?.trim() ||
    `EMP-${created.user.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

  const { error: profileErr } = await adminClient
    .from("profiles")
    .update({
      full_name: fullName,
      employee_id: empId,
      department: params.department?.trim() || null,
      designation: params.designation?.trim() || null,
      role: params.role,
      account_type: "ORGANIZATION",
      is_active: true,
    })
    .eq("id", created.user.id);

  if (profileErr) {
    return { ok: false as const, error: profileErr.message };
  }

  await logAuditEvent({
    actorId: auth.userId,
    action: "ADMIN_CREATE_EMPLOYEE",
    entityType: "profiles",
    entityId: created.user.id,
    newData: {
      email,
      full_name: fullName,
      employee_id: empId,
      role: params.role,
      account_type: "ORGANIZATION",
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/employees");
  return { ok: true as const };
}

export async function adminReviewLeaveAction(params: {
  leaveId: string;
  decision: "APPROVED" | "REJECTED";
  remarks?: string;
}) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  const { data: leave } = await supabase
    .from("leave_applications")
    .select("*")
    .eq("id", params.leaveId)
    .single();

  if (!leave) return { ok: false as const, error: "Leave request not found." };

  const { error } = await supabase
    .from("leave_applications")
    .update({
      status: params.decision,
      reviewed_by: auth.userId,
      reviewed_at: new Date().toISOString(),
      review_remarks: params.remarks?.trim() || null,
    })
    .eq("id", params.leaveId);

  if (error) return { ok: false as const, error: error.message };

  if (params.decision === "APPROVED") {
    // Clear any stale ABSENT records covered by the approved leave
    await supabase
      .from("attendance_records")
      .delete()
      .eq("user_id", leave.user_id)
      .eq("status", "ABSENT")
      .gte("attendance_date", leave.from_date)
      .lte("attendance_date", leave.to_date);
  }

  await createInAppNotification({
    userId: leave.user_id,
    title: `Leave ${params.decision === "APPROVED" ? "Approved" : "Rejected"}`,
    message: `Your ${leave.leave_type} leave (${leave.from_date} to ${leave.to_date}) was ${params.decision.toLowerCase()}.`,
    category: "LEAVE",
    actionUrl: "/leaves",
  });

  await logAuditEvent({
    actorId: auth.userId,
    action: `LEAVE_${params.decision}`,
    entityType: "leave_applications",
    entityId: params.leaveId,
    newData: { status: params.decision, remarks: params.remarks },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/leaves");
  revalidatePath("/leaves");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function adminReviewExpenseAction(params: {
  expenseId: string;
  decision: "APPROVED" | "REJECTED";
  remarks?: string;
}) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  const { data: expense } = await supabase
    .from("expense_records")
    .select("*")
    .eq("id", params.expenseId)
    .single();

  if (!expense) return { ok: false as const, error: "Expense record not found." };

  const { error } = await supabase
    .from("expense_records")
    .update({
      approval_status: params.decision,
      reviewed_by: auth.userId,
      reviewed_at: new Date().toISOString(),
      review_remarks: params.remarks?.trim() || null,
    })
    .eq("id", params.expenseId);

  if (error) return { ok: false as const, error: error.message };

  await createInAppNotification({
    userId: expense.user_id,
    title: `Expense ${params.decision === "APPROVED" ? "Approved" : "Rejected"}`,
    message: `Your ${expense.category} claim (INR ${expense.amount}) was ${params.decision.toLowerCase()}.`,
    category: "EXPENSE",
    actionUrl: "/expenses",
  });

  await logAuditEvent({
    actorId: auth.userId,
    action: `EXPENSE_${params.decision}`,
    entityType: "expense_records",
    entityId: params.expenseId,
    newData: { approval_status: params.decision, remarks: params.remarks },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/expenses");
  revalidatePath("/expenses");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function adminUpsertAttendanceAction(params: {
  targetUserId: string;
  attendanceDate: string;
  status: AttendanceStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  remarks?: string | null;
  approveCorrection?: boolean;
}) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  const { policy } = await getActivePolicyAndOrgSettings();

  const checkInUTC = params.checkInTime
    ? istDateTimeToUTC(params.attendanceDate, params.checkInTime)
    : null;
  const checkOutUTC = params.checkOutTime
    ? istDateTimeToUTC(params.attendanceDate, params.checkOutTime)
    : null;

  if (checkInUTC && checkOutUTC && checkOutUTC < checkInUTC) {
    return {
      ok: false as const,
      error: "Check-out time cannot be earlier than check-in time.",
    };
  }

  const { data: existingRec } = await supabase
    .from("attendance_records")
    .select("break_minutes")
    .eq("user_id", params.targetUserId)
    .eq("attendance_date", params.attendanceDate)
    .maybeSingle();

  const metrics = evaluateAttendanceMetrics({
    attendanceDate: params.attendanceDate,
    checkInAt: checkInUTC,
    checkOutAt: checkOutUTC,
    breakMinutes: existingRec?.break_minutes ?? 0,
    policy,
    protectedStatus: params.status,
  });

  const payload = {
    user_id: params.targetUserId,
    attendance_date: params.attendanceDate,
    status: params.status,
    check_in_at: checkInUTC ? checkInUTC.toISOString() : null,
    check_out_at: checkOutUTC ? checkOutUTC.toISOString() : null,
    total_working_minutes:
      checkInUTC && checkOutUTC ? metrics.totalWorkingMinutes : 0,
    late_arrival_minutes: checkInUTC ? metrics.lateArrivalMinutes : 0,
    early_departure_minutes: checkOutUTC ? metrics.earlyDepartureMinutes : 0,
    is_late: checkInUTC ? metrics.isLate : false,
    is_early_departure: checkOutUTC ? metrics.isEarlyDeparture : false,
    entry_type: "MANUAL" as const,
    remarks: params.remarks?.trim() || null,
    correction_status: params.approveCorrection ? "APPROVED" : "NONE",
    corrected_by: auth.userId,
  };

  const { error } = await supabase
    .from("attendance_records")
    .upsert(payload, { onConflict: "user_id,attendance_date" });

  if (error) return { ok: false as const, error: error.message };

  await createInAppNotification({
    userId: params.targetUserId,
    title: "Attendance Updated by Admin",
    message: `Your attendance for ${params.attendanceDate} was updated to ${params.status}.`,
    category: "ATTENDANCE",
    actionUrl: "/attendance",
  });

  await logAuditEvent({
    actorId: auth.userId,
    action: "ADMIN_UPSERT_ATTENDANCE",
    entityType: "attendance_records",
    entityId: `${params.targetUserId}:${params.attendanceDate}`,
    newData: payload as unknown as Record<string, unknown>,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function adminSaveOrgSettingsAction(rawInput: unknown) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = orgSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid organization settings",
    };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("organization_settings")
    .select("id")
    .limit(1)
    .maybeSingle();

  const payload = {
    organization_name: parsed.data.organizationName,
    organization_logo_url: parsed.data.organizationLogoUrl || null,
    weekly_off_days: parsed.data.weeklyOffDays,
    email_notifications_enabled: parsed.data.emailNotificationsEnabled,
    allow_user_personal_holidays: parsed.data.allowUserPersonalHolidays,
    allow_user_attendance_edit: parsed.data.allowUserAttendanceEdit,
    site_visit_counts_as: parsed.data.siteVisitCountsAs,
  };

  if (existing) {
    const { error } = await supabase
      .from("organization_settings")
      .update(payload)
      .eq("id", existing.id);
    if (error) return { ok: false as const, error: error.message };
  } else {
    const { error } = await supabase.from("organization_settings").insert(payload);
    if (error) return { ok: false as const, error: error.message };
  }

  await logAuditEvent({
    actorId: auth.userId,
    action: "UPDATE_ORG_SETTINGS",
    entityType: "organization_settings",
    entityId: existing?.id ?? null,
    newData: payload,
  });

  invalidateBaselineSettingsCache();
  revalidatePath("/admin/settings");
  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/site-visits");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function adminSaveAttendancePolicyAction(rawInput: unknown) {
  const auth = await assertAdminApi();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = attendancePolicySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid policy settings",
    };
  }

  const normalizeTime = (t: string) => (t.length === 5 ? `${t}:00` : t);

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("attendance_policies")
    .select("id")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  const payload = {
    office_start_time: normalizeTime(parsed.data.officeStartTime),
    office_close_time: normalizeTime(parsed.data.officeCloseTime),
    required_daily_hours: parsed.data.requiredDailyHours,
    grace_period_minutes: parsed.data.gracePeriodMinutes,
    min_full_day_hours: parsed.data.minFullDayHours,
    min_half_day_hours: parsed.data.minHalfDayHours,
    early_departure_threshold_minutes: parsed.data.earlyDepartureThresholdMinutes,
    overtime_enabled: parsed.data.overtimeEnabled,
    present_unit: parsed.data.presentUnit,
    half_day_unit: parsed.data.halfDayUnit,
    paid_leave_unit: parsed.data.paidLeaveUnit,
    unpaid_leave_unit: parsed.data.unpaidLeaveUnit,
    wfh_counts_as_present: parsed.data.wfhCountsAsPresent,
    site_visit_counts_as_present: parsed.data.siteVisitCountsAsPresent,
  };

  if (existing) {
    const { error } = await supabase
      .from("attendance_policies")
      .update(payload)
      .eq("id", existing.id);
    if (error) return { ok: false as const, error: error.message };
  } else {
    const { error } = await supabase.from("attendance_policies").insert(payload);
    if (error) return { ok: false as const, error: error.message };
  }

  await logAuditEvent({
    actorId: auth.userId,
    action: "UPDATE_ATTENDANCE_POLICY",
    entityType: "attendance_policies",
    entityId: existing?.id ?? null,
    newData: payload,
  });

  invalidateBaselineSettingsCache();
  revalidatePath("/admin/settings");
  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/site-visits");
  revalidatePath("/reports");
  return { ok: true as const };
}
