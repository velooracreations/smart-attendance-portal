import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function getServerPrivilegeClient() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return createAdminClient();
  }
  return null;
}

export async function logAuditEvent(params: {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
}) {
  try {
    const client = getServerPrivilegeClient() ?? (await createClient());
    await client.from("audit_logs").insert({
      actor_id: params.actorId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      old_data: params.oldData ?? null,
      new_data: params.newData ?? null,
    });
  } catch (err) {
    console.error("Failed to record audit event:", err);
  }
}

export async function createInAppNotification(params: {
  userId: string;
  title: string;
  message: string;
  category?: string;
  actionUrl?: string;
  sendEmailIfEnabled?: boolean;
  recipientEmail?: string;
}) {
  try {
    const client = getServerPrivilegeClient() ?? (await createClient());
    await client.from("notifications").insert({
      user_id: params.userId,
      title: params.title,
      message: params.message,
      category: params.category ?? "SYSTEM",
      action_url: params.actionUrl ?? null,
    });

    if (
      params.sendEmailIfEnabled &&
      params.recipientEmail &&
      process.env.ENABLE_EMAIL_NOTIFICATIONS === "true" &&
      process.env.RESEND_API_KEY
    ) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || "noreply@attendance-portal.local",
          to: [params.recipientEmail],
          subject: params.title,
          text: params.message,
        }),
      }).catch(() => {});
    }
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function notifyAllAdmins(params: {
  title: string;
  message: string;
  category?: string;
  actionUrl?: string;
}) {
  try {
    const client = getServerPrivilegeClient() ?? (await createClient());
    const { data: admins } = await client
      .from("profiles")
      .select("id")
      .eq("role", "ADMIN")
      .eq("is_active", true);

    if (!admins || admins.length === 0) return;

    await client.from("notifications").insert(
      admins.map((admin) => ({
        user_id: admin.id,
        title: params.title,
        message: params.message,
        category: params.category ?? "ADMIN",
        action_url: params.actionUrl ?? "/admin",
      }))
    );
  } catch (err) {
    console.error("Failed to notify admins:", err);
  }
}
