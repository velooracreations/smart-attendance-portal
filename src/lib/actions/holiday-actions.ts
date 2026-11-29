"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  getActivePolicyAndOrgSettings,
  getApiAuthContext,
} from "@/lib/security/rbac";
import { logAuditEvent } from "@/lib/security/audit";
import { holidaySchema } from "@/lib/validations/schemas";

export async function createHolidayAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = holidaySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid holiday details",
    };
  }

  const input = parsed.data;
  const isAdmin = auth.profile.role === "ADMIN";
  const { orgSettings } = await getActivePolicyAndOrgSettings();

  if (!isAdmin && !orgSettings.allow_user_personal_holidays) {
    return {
      ok: false as const,
      error: "Personal holiday creation is disabled by your administrator.",
    };
  }

  const isOrgWide = isAdmin ? input.isOrgWide : false;
  const holidayType = isAdmin ? input.holidayType : "PERSONAL";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("holiday_records")
    .insert({
      holiday_name: input.holidayName,
      holiday_date: input.holidayDate,
      holiday_type: holidayType,
      description: input.description || null,
      is_org_wide: isOrgWide,
      applicable_user_id: isOrgWide ? null : auth.userId,
      created_by: auth.userId,
    })
    .select("id")
    .single();

  if (error) return { ok: false as const, error: error.message };

  await logAuditEvent({
    actorId: auth.userId,
    action: "CREATE_HOLIDAY",
    entityType: "holiday_records",
    entityId: data?.id ?? null,
    newData: { ...input, isOrgWide, holidayType },
  });

  revalidatePath("/holidays");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function deleteHolidayAction(holidayId: string) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  let query = supabase.from("holiday_records").delete().eq("id", holidayId);

  if (auth.profile.role !== "ADMIN") {
    query = query.eq("is_org_wide", false).eq("applicable_user_id", auth.userId);
  }

  const { error } = await query;
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/holidays");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
