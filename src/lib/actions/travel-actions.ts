"use server";

import { revalidatePath } from "next/cache";
import { differenceInMinutes } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import {
  getActivePolicyAndOrgSettings,
  getApiAuthContext,
} from "@/lib/security/rbac";
import { logAuditEvent, notifyAllAdmins } from "@/lib/security/audit";
import { istDateTimeToUTC, getISTDayOfWeek } from "@/lib/calculations/ist-time";
import {
  expenseRecordSchema,
  siteVisitSchema,
  travelRecordSchema,
} from "@/lib/validations/schemas";

export async function createSiteVisitAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = siteVisitSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid site visit data",
    };
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { orgSettings } = await getActivePolicyAndOrgSettings();

  const checkInUTC = input.checkInTime
    ? istDateTimeToUTC(input.visitDate, input.checkInTime)
    : null;
  const checkOutUTC = input.checkOutTime
    ? istDateTimeToUTC(input.visitDate, input.checkOutTime)
    : null;

  const durationMinutes =
    checkInUTC && checkOutUTC && checkOutUTC >= checkInUTC
      ? differenceInMinutes(checkOutUTC, checkInUTC)
      : 0;

  // Link to existing attendance record for that date, OR create one ONLY if not a holiday/weekly off/approved leave
  // (Never double-counts multiple site visits as extra attendance days or erases off-days!)
  let { data: attendanceRecord } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("user_id", auth.userId)
    .eq("attendance_date", input.visitDate)
    .maybeSingle();

  if (!attendanceRecord) {
    const [{ data: holidayRow }, { data: approvedLeave }] = await Promise.all([
      supabase
        .from("holiday_records")
        .select("id")
        .eq("holiday_date", input.visitDate)
        .or(`is_org_wide.eq.true,applicable_user_id.eq.${auth.userId}`)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("leave_applications")
        .select("id")
        .eq("user_id", auth.userId)
        .eq("status", "APPROVED")
        .lte("from_date", input.visitDate)
        .gte("to_date", input.visitDate)
        .limit(1)
        .maybeSingle(),
    ]);

    const isWeeklyOff = orgSettings.weekly_off_days.includes(
      getISTDayOfWeek(input.visitDate)
    );

    if (!holidayRow && !isWeeklyOff && !approvedLeave) {
      const initialStatus =
        orgSettings.site_visit_counts_as === "PRESENT" ? "PRESENT" : "SITE_VISIT";
      const { data: createdAtt } = await supabase
        .from("attendance_records")
        .insert({
          user_id: auth.userId,
          attendance_date: input.visitDate,
          status: initialStatus,
          check_in_at: checkInUTC ? checkInUTC.toISOString() : null,
          check_out_at: checkOutUTC ? checkOutUTC.toISOString() : null,
          total_working_minutes: durationMinutes,
          entry_type: "MANUAL",
          location_text: `${input.companyName} - ${input.siteLocation}`,
          remarks: input.visitPurpose?.trim()
            ? `Linked from Site Visit: ${input.visitPurpose.trim()}`
            : `Linked from Site Visit: ${input.companyName}`,
        })
        .select("id")
        .single();

      attendanceRecord = createdAtt;
    }
  }

  const { data: visit, error } = await supabase
    .from("site_visits")
    .insert({
      user_id: auth.userId,
      attendance_record_id: attendanceRecord?.id ?? null,
      visit_date: input.visitDate,
      client_name: input.clientName?.trim() || input.companyName,
      company_name: input.companyName,
      site_location: input.siteLocation,
      address: input.address?.trim() || input.siteLocation,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      contact_person: input.contactPerson || null,
      contact_number: input.contactNumber || null,
      visit_purpose: input.visitPurpose?.trim() || "",
      check_in_at: checkInUTC ? checkInUTC.toISOString() : null,
      check_out_at: checkOutUTC ? checkOutUTC.toISOString() : null,
      visit_duration_minutes: durationMinutes,
      visit_status: input.visitStatus,
      remarks: input.remarks || null,
      attachment_paths: input.attachmentPaths ?? [],
    })
    .select("id")
    .single();

  if (error) return { ok: false as const, error: error.message };

  await logAuditEvent({
    actorId: auth.userId,
    action: "CREATE_SITE_VISIT",
    entityType: "site_visits",
    entityId: visit?.id ?? null,
    newData: input as unknown as Record<string, unknown>,
  });

  revalidatePath("/site-visits");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function deleteSiteVisitAction(visitId: string) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  let query = supabase.from("site_visits").delete().eq("id", visitId);
  if (auth.profile.role !== "ADMIN") query = query.eq("user_id", auth.userId);

  const { error } = await query;
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/site-visits");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { ok: true as const };
}

export async function saveTravelRecordAction(
  rawInput: unknown,
  editingId?: string | null
) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = travelRecordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid travel data",
    };
  }

  const input = parsed.data;
  const supabase = await createClient();

  const updatePayload = {
    site_visit_id: input.siteVisitId || null,
    travel_date: input.travelDate,
    starting_location: input.startingLocation,
    starting_lat: input.startingLat ?? null,
    starting_lng: input.startingLng ?? null,
    destination: input.destination,
    destination_lat: input.destinationLat ?? null,
    destination_lng: input.destinationLng ?? null,
    travel_purpose: input.travelPurpose,
    travel_mode: input.travelMode,
    departure_time: input.departureTime || null,
    arrival_time: input.arrivalTime || null,
    distance_km: input.distanceKm,
    distance_source: input.distanceSource,
    client_company_name: input.clientCompanyName || null,
    remarks: input.remarks || null,
  };

  if (editingId) {
    let q = supabase.from("travel_records").update(updatePayload).eq("id", editingId);
    if (auth.profile.role !== "ADMIN") q = q.eq("user_id", auth.userId);
    const { error } = await q;
    if (error) return { ok: false as const, error: error.message };

    await logAuditEvent({
      actorId: auth.userId,
      action: "UPDATE_TRAVEL_RECORD",
      entityType: "travel_records",
      entityId: editingId,
      newData: updatePayload,
    });
  } else {
    const insertPayload = { user_id: auth.userId, ...updatePayload };
    const { data, error } = await supabase
      .from("travel_records")
      .insert(insertPayload)
      .select("id")
      .single();
    if (error) return { ok: false as const, error: error.message };

    await logAuditEvent({
      actorId: auth.userId,
      action: "CREATE_TRAVEL_RECORD",
      entityType: "travel_records",
      entityId: data?.id ?? null,
      newData: insertPayload,
    });
  }

  revalidatePath("/travel");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function deleteTravelRecordAction(travelId: string) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  let query = supabase.from("travel_records").delete().eq("id", travelId);
  if (auth.profile.role !== "ADMIN") query = query.eq("user_id", auth.userId);

  const { error } = await query;
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/travel");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { ok: true as const };
}

export async function createExpenseRecordAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = expenseRecordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid expense entry",
    };
  }

  const input = parsed.data;
  const isPersonal = auth.profile.account_type === "PERSONAL";
  const initialApprovalStatus = isPersonal ? "APPROVED" : "PENDING";
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("expense_records")
    .insert({
      user_id: auth.userId,
      travel_record_id: input.travelRecordId || null,
      expense_date: input.expenseDate,
      category: input.category,
      amount: input.amount,
      description: input.description,
      receipt_path: input.receiptPath || null,
      payment_method: input.paymentMethod,
      approval_status: initialApprovalStatus,
      reviewed_at: isPersonal ? new Date().toISOString() : null,
      review_remarks: isPersonal ? "Self-recorded (Personal Mode)" : null,
    })
    .select("id")
    .single();

  if (error) return { ok: false as const, error: error.message };

  if (!isPersonal) {
    await notifyAllAdmins({
      title: "New Expense Submission",
      message: `${auth.profile.full_name} submitted a ${input.category} expense of INR ${input.amount}.`,
      category: "EXPENSE",
      actionUrl: "/admin/expenses",
    });
  }

  await logAuditEvent({
    actorId: auth.userId,
    action: isPersonal ? "RECORD_PERSONAL_EXPENSE" : "CREATE_EXPENSE",
    entityType: "expense_records",
    entityId: data?.id ?? null,
    newData: { ...input, approval_status: initialApprovalStatus },
  });

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  revalidatePath("/admin/expenses");
  return { ok: true as const, isPersonal };
}

export async function deletePendingExpenseAction(expenseId: string) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  let query = supabase.from("expense_records").delete().eq("id", expenseId);
  if (auth.profile.role !== "ADMIN" && auth.profile.account_type !== "PERSONAL") {
    query = query.eq("user_id", auth.userId).eq("approval_status", "PENDING");
  } else if (auth.profile.account_type === "PERSONAL") {
    query = query.eq("user_id", auth.userId);
  }

  const { error } = await query;
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
