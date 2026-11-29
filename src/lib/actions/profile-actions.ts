"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getApiAuthContext } from "@/lib/security/rbac";
import { logAuditEvent } from "@/lib/security/audit";
import { profileUpdateSchema } from "@/lib/validations/schemas";

export async function updateProfileAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = profileUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid profile data",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      department: parsed.data.department || null,
      designation: parsed.data.designation || null,
      phone: parsed.data.phone || null,
    })
    .eq("id", auth.userId);

  if (error) return { ok: false as const, error: error.message };

  await logAuditEvent({
    actorId: auth.userId,
    action: "UPDATE_PROFILE",
    entityType: "profiles",
    entityId: auth.userId,
    newData: parsed.data as unknown as Record<string, unknown>,
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function updateUserPreferencesAction(prefs: {
  in_app: boolean;
  email: boolean;
}) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      notification_preferences: {
        in_app: Boolean(prefs.in_app),
        email: Boolean(prefs.email),
      },
    })
    .eq("id", auth.userId);

  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/settings");
  return { ok: true as const };
}
