"use server";

import { revalidatePath } from "next/cache";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getApiAuthContext } from "@/lib/security/rbac";
import { logAuditEvent, notifyAllAdmins } from "@/lib/security/audit";
import { leaveApplicationSchema } from "@/lib/validations/schemas";

export async function submitLeaveAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = leaveApplicationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid leave application",
    };
  }

  const input = parsed.data;
  const daysDiff =
    differenceInCalendarDays(parseISO(input.toDate), parseISO(input.fromDate)) + 1;

  let totalDays = Math.max(1, daysDiff);
  if (
    input.leaveType === "SHORT_LEAVE" ||
    input.leaveType === "EARLY_LEAVE" ||
    input.durationType === "SHORT_LEAVE" ||
    input.durationType === "HOURLY"
  ) {
    totalDays = 0.25;
  } else if (
    input.durationType === "HALF_DAY" ||
    input.leaveType === "HALF_DAY"
  ) {
    totalDays = 0.5;
  }

  const isPersonal = auth.profile.account_type === "PERSONAL";
  const initialStatus = isPersonal ? "APPROVED" : "PENDING";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leave_applications")
    .insert({
      user_id: auth.userId,
      leave_type: input.leaveType,
      from_date: input.fromDate,
      to_date: input.toDate,
      duration_type: input.durationType,
      total_days: totalDays,
      reason: input.reason,
      attachment_path: input.attachmentPath || null,
      status: initialStatus,
      reviewed_at: isPersonal ? new Date().toISOString() : null,
      review_remarks: isPersonal ? "Self-recorded (Personal Mode)" : null,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false as const, error: error.message };
  }

  if (!isPersonal) {
    await notifyAllAdmins({
      title: "New Leave Application",
      message: `${auth.profile.full_name} applied for ${input.leaveType} leave (${input.fromDate} to ${input.toDate}).`,
      category: "LEAVE",
      actionUrl: "/admin/leaves",
    });
  }

  await logAuditEvent({
    actorId: auth.userId,
    action: isPersonal ? "RECORD_PERSONAL_LEAVE" : "SUBMIT_LEAVE",
    entityType: "leave_applications",
    entityId: data?.id ?? null,
    newData: { ...input, status: initialStatus },
  });

  revalidatePath("/leaves");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  revalidatePath("/admin/leaves");
  return { ok: true as const, isPersonal };
}

export async function deletePendingLeaveAction(leaveId: string) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  let query = supabase
    .from("leave_applications")
    .delete()
    .eq("id", leaveId)
    .eq("user_id", auth.userId);

  if (auth.profile.account_type !== "PERSONAL") {
    query = query.eq("status", "PENDING");
  }

  const { error } = await query;
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/leaves");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
