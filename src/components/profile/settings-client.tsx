"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Globe, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { updateUserPreferencesAction } from "@/lib/actions/profile-actions";
import type { Profile } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function SettingsClient({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [inApp, setInApp] = useState(profile.notification_preferences?.in_app ?? true);
  const [email, setEmail] = useState(profile.notification_preferences?.email ?? false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const res = await updateUserPreferencesAction({ in_app: inApp, email });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Notification preferences saved.");
    router.refresh();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Portal Settings</h1>
        <p className="text-sm text-slate-600">
          Configure notification delivery and timezone preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-[#172554]">
            <Bell className="h-4 w-4 text-[#2563EB]" /> Notification Preferences
          </CardTitle>
          <CardDescription>
            Receive alerts for attendance entries, leave approvals, and expense reviews.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="inApp">In-App Notifications</Label>
              <p className="text-xs text-slate-500 mt-0.5">
                Show updates in the portal notification bell.
              </p>
            </div>
            <Switch id="inApp" checked={inApp} onCheckedChange={setInApp} />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="emailNotif">Email Notifications</Label>
              <p className="text-xs text-slate-500 mt-0.5">
                Receive transactional emails when enabled by your organization.
              </p>
            </div>
            <Switch id="emailNotif" checked={email} onCheckedChange={setEmail} />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-[#172554]" />
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Default Timezone
                </p>
                <p className="text-xs text-slate-500">
                  All attendance timestamps are calculated in IST.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold text-[#172554] bg-white px-2.5 py-1 rounded-md border border-slate-200">
              Asia/Kolkata (IST)
            </span>
          </div>

          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Preferences
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
