"use server";

import { revalidatePath } from "next/cache";
import { differenceInMinutes } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import {
  getActivePolicyAndOrgSettings,
  getApiAuthContext,
} from "@/lib/security/rbac";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  createInAppNotification,
  logAuditEvent,
  notifyAllAdmins,
} from "@/lib/security/audit";
import { evaluateAttendanceMetrics } from "@/lib/calculations/attendance-rules";
import {
  getISTDayOfWeek,
  getTodayISTDate,
  istDateTimeToUTC,
} from "@/lib/calculations/ist-time";
import { manualAttendanceSchema } from "@/lib/validations/schemas";
import type { AttendanceStatus } from "@/types/portal";

const NON_ADMIN_ALLOWED_STATUSES: AttendanceStatus[] = [
  "PRESENT",
  "HALF_DAY",
  "WORK_FROM_HOME",
  "SITE_VISIT",
];

export async function checkInAction(payload?: {
  locationText?: string;
  remarks?: string;
  mode?: "PRESENT" | "WORK_FROM_HOME" | "SITE_VISIT";
}) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const rl = checkRateLimit(`checkin:${auth.userId}`, 20, 60_000);
  if (!rl.allowed) {
    return { ok: false as const, error: "Too many requests. Please wait a moment." };
  }

  const supabase = await createClient();
  const now = new Date();
  const todayIST = getTodayISTDate(now);
  const { policy } = await getActivePolicyAndOrgSettings(auth.profile);

  const { data: existingRecord } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("attendance_date", todayIST)
    .maybeSingle();

  if (existingRecord) {
    const { data: openSession } = await supabase
      .from("attendance_sessions")
      .select("id")
      .eq("attendance_record_id", existingRecord.id)
      .is("check_out_at", null)
      .maybeSingle();

    if (openSession) {
      return {
        ok: false as const,
        error: "You already have an active check-in session. Check out before starting another.",
      };
    }
  }

  const checkInISO = now.toISOString();
  const targetStatus: AttendanceStatus = payload?.mode ?? "PRESENT";

  const firstCheckIn = existingRecord?.check_in_at
    ? new Date(existingRecord.check_in_at)
    : now;

  const metrics = evaluateAttendanceMetrics({
    attendanceDate: todayIST,
    checkInAt: firstCheckIn,
    checkOutAt: null,
    breakMinutes: existingRecord?.break_minutes ?? 0,
    policy,
  });

  let recordId = existingRecord?.id;

  if (!existingRecord) {
    const { data: created, error: insertErr } = await supabase
      .from("attendance_records")
      .insert({
        user_id: auth.userId,
        attendance_date: todayIST,
        status: targetStatus,
        check_in_at: checkInISO,
        late_arrival_minutes: metrics.lateArrivalMinutes,
        is_late: metrics.isLate,
        entry_type: "AUTOMATIC",
        location_text: payload?.locationText?.trim() || null,
        remarks: payload?.remarks?.trim() || null,
      })
      .select("id")
      .single();

    if (insertErr || !created) {
      return { ok: false as const, error: insertErr?.message ?? "Check-in failed" };
    }
    recordId = created.id;
  } else {
    const needsInitialCheckIn =
      !existingRecord.check_in_at || existingRecord.status === "ABSENT";
    const { error: updateErr } = await supabase
      .from("attendance_records")
      .update({
        status:
          existingRecord.status === "ABSENT" ? targetStatus : existingRecord.status,
        check_in_at: needsInitialCheckIn ? checkInISO : existingRecord.check_in_at,
        late_arrival_minutes: needsInitialCheckIn
          ? metrics.lateArrivalMinutes
          : existingRecord.late_arrival_minutes,
        is_late: needsInitialCheckIn ? metrics.isLate : existingRecord.is_late,
        corrected_by:
          existingRecord.status === "ABSENT" ? null : existingRecord.corrected_by,
        location_text: payload?.locationText?.trim() || existingRecord.location_text,
        remarks: payload?.remarks?.trim() || existingRecord.remarks,
      })
      .eq("id", existingRecord.id);

    if (updateErr) {
      return { ok: false as const, error: updateErr.message };
    }
  }

  const { error: sessionErr } = await supabase.from("attendance_sessions").insert({
    attendance_record_id: recordId,
    user_id: auth.userId,
    session_date: todayIST,
    check_in_at: checkInISO,
    location_text: payload?.locationText?.trim() || null,
    remarks: payload?.remarks?.trim() || null,
  });

  if (sessionErr) {
    return { ok: false as const, error: sessionErr.message };
  }

  await createInAppNotification({
    userId: auth.userId,
    title: "Checked In (IST)",
    message: `Attendance checked in for ${todayIST}${
      metrics.isLate ? ` (Late by ${metrics.lateArrivalMinutes} mins)` : ""
    }.`,
    category: "ATTENDANCE",
    actionUrl: "/attendance",
  });

  await logAuditEvent({
    actorId: auth.userId,
    action: "CHECK_IN",
    entityType: "attendance_records",
    entityId: recordId,
    newData: { attendance_date: todayIST, check_in_at: checkInISO, mode: targetStatus },
  });

  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");

  return { ok: true as const };
}

export async function checkOutAction(payload?: {
  locationText?: string;
  remarks?: string;
  breakMinutes?: number;
  isEarlyLeave?: boolean;
  earlyLeaveReason?: string;
}) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const rl = checkRateLimit(`checkout:${auth.userId}`, 20, 60_000);
  if (!rl.allowed) {
    return { ok: false as const, error: "Too many requests. Please wait a moment." };
  }

  const supabase = await createClient();
  const now = new Date();
  const todayIST = getTodayISTDate(now);
  const { policy, orgSettings } = await getActivePolicyAndOrgSettings(auth.profile);

  const { data: record } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("attendance_date", todayIST)
    .maybeSingle();

  if (!record) {
    return { ok: false as const, error: "No check-in record found for today." };
  }

  const { data: openSession } = await supabase
    .from("attendance_sessions")
    .select("*")
    .eq("attendance_record_id", record.id)
    .is("check_out_at", null)
    .order("check_in_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!openSession) {
    return { ok: false as const, error: "No active check-in session to check out from." };
  }

  const checkOutISO = now.toISOString();
  const sessionDuration = Math.max(
    0,
    differenceInMinutes(now, new Date(openSession.check_in_at))
  );

  const { error: sessionUpdateErr } = await supabase
    .from("attendance_sessions")
    .update({
      check_out_at: checkOutISO,
      duration_minutes: sessionDuration,
      remarks: payload?.remarks?.trim() || openSession.remarks,
    })
    .eq("id", openSession.id);

  if (sessionUpdateErr) {
    return { ok: false as const, error: sessionUpdateErr.message };
  }

  const { data: allSessions } = await supabase
    .from("attendance_sessions")
    .select("duration_minutes")
    .eq("attendance_record_id", record.id);

  const totalSessionMinutes = (allSessions ?? []).reduce(
    (sum, s) => sum + (s.duration_minutes || 0),
    0
  );

  const [{ data: holidayRow }, { data: approvedLeave }] = await Promise.all([
    supabase
      .from("holiday_records")
      .select("id")
      .eq("holiday_date", todayIST)
      .or(`is_org_wide.eq.true,applicable_user_id.eq.${auth.userId}`)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("leave_applications")
      .select("leave_type, duration_type")
      .eq("user_id", auth.userId)
      .eq("status", "APPROVED")
      .lte("from_date", todayIST)
      .gte("to_date", todayIST)
      .limit(1)
      .maybeSingle(),
  ]);

  let protectedStatus: AttendanceStatus | null = null;
  if (holidayRow) {
    protectedStatus = "HOLIDAY";
  } else if (orgSettings.weekly_off_days.includes(getISTDayOfWeek(todayIST))) {
    protectedStatus = "WEEKLY_OFF";
  } else if (approvedLeave) {
    if (
      approvedLeave.duration_type === "HALF_DAY" ||
      approvedLeave.leave_type === "HALF_DAY"
    ) {
      protectedStatus = null; // allow half-day/present evaluation based on worked hours
    } else {
      protectedStatus =
        approvedLeave.leave_type === "UNPAID" ? "UNPAID_LEAVE" : "PAID_LEAVE";
    }
  }

  const breakMins =
    typeof payload?.breakMinutes === "number"
      ? payload.breakMinutes
      : record.break_minutes || 0;

  const metrics = evaluateAttendanceMetrics({
    attendanceDate: todayIST,
    checkInAt: record.check_in_at,
    checkOutAt: checkOutISO,
    breakMinutes: breakMins,
    totalSessionMinutes,
    policy,
    protectedStatus,
  });

  // Preserve WORK_FROM_HOME or SITE_VISIT ONLY when full-day working hours are met;
  // otherwise apply HALF_DAY suggestion per policy.
  let finalStatus: AttendanceStatus = protectedStatus ?? metrics.suggestedStatus;
  if (
    !protectedStatus &&
    (record.status === "WORK_FROM_HOME" || record.status === "SITE_VISIT") &&
    metrics.suggestedStatus === "PRESENT"
  ) {
    finalStatus = record.status as AttendanceStatus;
  }

  const isEarlyRequested = Boolean(payload?.isEarlyLeave);
  const earlyReason = payload?.earlyLeaveReason?.trim();
  const effectiveEarlyDeparture = metrics.isEarlyDeparture || isEarlyRequested;

  let combinedRemarks = payload?.remarks?.trim() || record.remarks || "";
  if (isEarlyRequested) {
    const earlyNote = earlyReason ? `Early Leave: ${earlyReason}` : "Early Leave";
    combinedRemarks = combinedRemarks
      ? `${combinedRemarks} | ${earlyNote}`
      : earlyNote;
  }

  const { error: recordUpdateErr } = await supabase
    .from("attendance_records")
    .update({
      check_out_at: checkOutISO,
      total_working_minutes: metrics.totalWorkingMinutes,
      break_minutes: breakMins,
      late_arrival_minutes: protectedStatus ? 0 : record.late_arrival_minutes,
      is_late: protectedStatus ? false : record.is_late,
      early_departure_minutes: metrics.earlyDepartureMinutes,
      is_early_departure: effectiveEarlyDeparture,
      status: finalStatus,
      remarks: combinedRemarks || null,
    })
    .eq("id", record.id);

  if (recordUpdateErr) {
    return { ok: false as const, error: recordUpdateErr.message };
  }

  // If Early Leave was requested in Personal Mode, auto-record in leave applications
  if (isEarlyRequested && auth.profile.account_type === "PERSONAL") {
    await supabase.from("leave_applications").insert({
      user_id: auth.userId,
      leave_type: "EARLY_LEAVE",
      from_date: todayIST,
      to_date: todayIST,
      duration_type: "SHORT_LEAVE",
      total_days: 0.25,
      reason: earlyReason || "Early departure recorded during checkout",
      status: "APPROVED",
      reviewed_at: checkOutISO,
      review_remarks: "Self-recorded Early Leave (Personal Mode)",
    });
  }

  await createInAppNotification({
    userId: auth.userId,
    title: "Checked Out (IST)",
    message: `Checked out for ${todayIST}. Worked ${Math.floor(
      metrics.totalWorkingMinutes / 60
    )}h ${metrics.totalWorkingMinutes % 60}m.`,
    category: "ATTENDANCE",
    actionUrl: "/attendance",
  });

  await logAuditEvent({
    actorId: auth.userId,
    action: "CHECK_OUT",
    entityType: "attendance_records",
    entityId: record.id,
    newData: {
      check_out_at: checkOutISO,
      total_working_minutes: metrics.totalWorkingMinutes,
      status: finalStatus,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");

  return { ok: true as const };
}

export async function saveManualAttendanceAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = manualAttendanceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid attendance input",
    };
  }

  const input = parsed.data;
  const isAdmin = auth.profile.role === "ADMIN";
  const isPersonal = auth.profile.account_type === "PERSONAL";
  const supabase = await createClient();
  const { policy, orgSettings } = await getActivePolicyAndOrgSettings(auth.profile);

  if (!isAdmin && !isPersonal && !orgSettings.allow_user_attendance_edit) {
    return {
      ok: false as const,
      error: "Manual attendance edits are disabled by organization policy.",
    };
  }

  if (!isAdmin && !isPersonal && !NON_ADMIN_ALLOWED_STATUSES.includes(input.status)) {
    return {
      ok: false as const,
      error:
        "Leaves, holidays, and weekly offs must be requested through the Leave / Holiday modules or approved by an administrator.",
    };
  }

  const checkInUTC = input.checkInTime
    ? istDateTimeToUTC(input.attendanceDate, input.checkInTime)
    : null;
  const checkOutUTC = input.checkOutTime
    ? istDateTimeToUTC(input.attendanceDate, input.checkOutTime)
    : null;

  if (checkInUTC && checkOutUTC && checkOutUTC < checkInUTC) {
    return {
      ok: false as const,
      error: "Check-out time cannot be earlier than check-in time.",
    };
  }

  const metrics = evaluateAttendanceMetrics({
    attendanceDate: input.attendanceDate,
    checkInAt: checkInUTC,
    checkOutAt: checkOutUTC,
    breakMinutes: input.breakMinutes,
    policy,
    protectedStatus:
      input.status === "WORK_FROM_HOME" || input.status === "SITE_VISIT"
        ? null
        : input.status,
  });

  const { data: existing } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("attendance_date", input.attendanceDate)
    .maybeSingle();

  if (existing && !isAdmin && !isPersonal) {
    const reason = input.correctionReason?.trim() || "";
    if (reason.length < 5) {
      return {
        ok: false as const,
        error:
          "An explanation (at least 5 characters) is required when requesting a correction to an existing attendance record.",
      };
    }

    // Do NOT overwrite live status/hours while correction is pending admin approval
    const requestedSummary = `[Requested: ${input.status}${
      input.checkInTime ? ` | In ${input.checkInTime}` : ""
    }${input.checkOutTime ? ` | Out ${input.checkOutTime}` : ""}] ${reason}`;

    const { error } = await supabase
      .from("attendance_records")
      .update({
        correction_reason: requestedSummary,
        correction_status: "PENDING",
      })
      .eq("id", existing.id);

    if (error) return { ok: false as const, error: error.message };

    await notifyAllAdmins({
      title: "Attendance Correction Request",
      message: `${auth.profile.full_name} requested a correction for ${input.attendanceDate}: ${requestedSummary}`,
      category: "CORRECTION",
      actionUrl: `/admin/attendance?date=${input.attendanceDate}`,
    });

    await logAuditEvent({
      actorId: auth.userId,
      action: "REQUEST_ATTENDANCE_CORRECTION",
      entityType: "attendance_records",
      entityId: existing.id,
      oldData: existing as unknown as Record<string, unknown>,
      newData: { correction_reason: requestedSummary, correction_status: "PENDING" },
    });

    revalidatePath("/attendance");
    revalidatePath("/admin/attendance");
    return { ok: true as const, pendingApproval: true };
  }

  const payload = {
    user_id: auth.userId,
    attendance_date: input.attendanceDate,
    status: input.status,
    check_in_at: checkInUTC ? checkInUTC.toISOString() : null,
    check_out_at: checkOutUTC ? checkOutUTC.toISOString() : null,
    total_working_minutes:
      checkInUTC && checkOutUTC ? metrics.totalWorkingMinutes : 0,
    break_minutes: input.breakMinutes,
    late_arrival_minutes: checkInUTC ? metrics.lateArrivalMinutes : 0,
    early_departure_minutes: checkOutUTC ? metrics.earlyDepartureMinutes : 0,
    is_late: checkInUTC ? metrics.isLate : false,
    is_early_departure: checkOutUTC ? metrics.isEarlyDeparture : false,
    entry_type: "MANUAL" as const,
    location_text: input.locationText || null,
    remarks: input.remarks || null,
    correction_reason: input.correctionReason || null,
    correction_status: existing ? ("APPROVED" as const) : ("NONE" as const),
    corrected_by: existing && isAdmin ? auth.userId : null,
  };

  if (existing) {
    const { error } = await supabase
      .from("attendance_records")
      .update(payload)
      .eq("id", existing.id);
    if (error) return { ok: false as const, error: error.message };

    await logAuditEvent({
      actorId: auth.userId,
      action: "UPDATE_MANUAL_ATTENDANCE",
      entityType: "attendance_records",
      entityId: existing.id,
      oldData: existing as unknown as Record<string, unknown>,
      newData: payload as unknown as Record<string, unknown>,
    });
  } else {
    const { data: created, error } = await supabase
      .from("attendance_records")
      .insert(payload)
      .select("id")
      .single();
    if (error) return { ok: false as const, error: error.message };

    await logAuditEvent({
      actorId: auth.userId,
      action: "CREATE_MANUAL_ATTENDANCE",
      entityType: "attendance_records",
      entityId: created?.id ?? null,
      newData: payload as unknown as Record<string, unknown>,
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/reports");

  return { ok: true as const, pendingApproval: false };
}

export async function deletePersonalAttendanceAction(recordId: string) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  if (auth.profile.account_type !== "PERSONAL" && auth.profile.role !== "ADMIN") {
    return {
      ok: false as const,
      error: "Only personal accounts or administrators can delete attendance entries.",
    };
  }

  const supabase = await createClient();
  let query = supabase.from("attendance_records").delete().eq("id", recordId);
  if (auth.profile.role !== "ADMIN") {
    query = query.eq("user_id", auth.userId);
  }

  const { error } = await query;
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  return { ok: true as const };
}
