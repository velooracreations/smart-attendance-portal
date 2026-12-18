"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  Globe,
  Info,
  KeyRound,
  Loader2,
  MapPin,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validations/schemas";
import {
  updateGeofenceSettingsAction,
  updatePersonalScheduleAction,
  updateUserPreferencesAction,
} from "@/lib/actions/profile-actions";
import {
  describeCycle,
  getAttendanceCycle,
  type AttendanceCycleType,
} from "@/lib/calculations/attendance-cycle";
import type { Profile } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const WEEKDAYS = [
  { idx: 0, label: "Sun" },
  { idx: 1, label: "Mon" },
  { idx: 2, label: "Tue" },
  { idx: 3, label: "Wed" },
  { idx: 4, label: "Thu" },
  { idx: 5, label: "Fri" },
  { idx: 6, label: "Sat" },
];

/** Ordinal suffix helper: 1→"1st", 2→"2nd", 3→"3rd", 4→"4th", …, 26→"26th" */
function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

export function SettingsClient({ profile }: { profile: Profile }) {
  const router = useRouter();
  const isPersonal = profile.account_type === "PERSONAL";

  const [inApp, setInApp] = useState(profile.notification_preferences?.in_app ?? true);
  const [email, setEmail] = useState(profile.notification_preferences?.email ?? false);
  const [saving, setSaving] = useState(false);

  // ── Password update state ────────────────────────────────────────────────
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // ── Smart Geofence state ─────────────────────────────────────────────────
  const existingGeo = profile.personal_policy?.geofence;
  const [geoEnabled, setGeoEnabled] = useState(existingGeo?.enabled ?? false);
  const [geoLat, setGeoLat] = useState(
    existingGeo?.latitude != null ? String(existingGeo.latitude) : ""
  );
  const [geoLng, setGeoLng] = useState(
    existingGeo?.longitude != null ? String(existingGeo.longitude) : ""
  );
  const [geoRadius, setGeoRadius] = useState(
    String(existingGeo?.radius_meters ?? 100)
  );
  const [geoAutoPunch, setGeoAutoPunch] = useState(
    existingGeo?.auto_punch ?? false
  );
  const [geoGraceMins, setGeoGraceMins] = useState(
    String(existingGeo?.exit_grace_minutes ?? 5)
  );
  const [capturingGeo, setCapturingGeo] = useState(false);
  const [savingGeo, setSavingGeo] = useState(false);

  // ── Personal work-schedule state ─────────────────────────────────────────
  const pp = profile.personal_policy ?? {};
  const [startTime, setStartTime] = useState(
    (pp.office_start_time ?? "09:30:00").slice(0, 5)
  );
  const [closeTime, setCloseTime] = useState(
    (pp.office_close_time ?? "18:30:00").slice(0, 5)
  );
  const [dailyHours, setDailyHours] = useState(
    String(pp.required_daily_hours ?? 8)
  );
  const [graceMins, setGraceMins] = useState(
    String(pp.grace_period_minutes ?? 15)
  );
  const [weeklyOffs, setWeeklyOffs] = useState<number[]>(
    pp.weekly_off_days ?? [0]
  );
  const [savingSchedule, setSavingSchedule] = useState(false);

  // ── Attendance cycle state ───────────────────────────────────────────────
  const [cycleType, setCycleType] = useState<AttendanceCycleType>(
    (pp.cycle_type as AttendanceCycleType) ?? "CALENDAR"
  );
  const [cycleStartDay, setCycleStartDay] = useState(
    String(pp.cycle_start_day ?? 26)
  );

  // Live preview of current cycle
  const previewCycle = getAttendanceCycle(
    new Date(),
    cycleType,
    Number(cycleStartDay) || 26
  );

  const toggleWeeklyOff = (idx: number) => {
    setWeeklyOffs((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
    );
  };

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

  const handleSavePersonalSchedule = async () => {
    const sd = Number(cycleStartDay);
    if (cycleType === "CUSTOM" && (isNaN(sd) || sd < 1 || sd > 28)) {
      toast.error("Cycle start day must be between 1 and 28.");
      return;
    }
    setSavingSchedule(true);
    const res = await updatePersonalScheduleAction({
      officeStartTime: startTime,
      officeCloseTime: closeTime,
      requiredDailyHours: Number(dailyHours),
      gracePeriodMinutes: Number(graceMins),
      weeklyOffDays: weeklyOffs,
      cycleType,
      cycleStartDay: sd,
    });
    setSavingSchedule(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Personal work schedule & attendance cycle updated.");
    router.refresh();
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = resetPasswordSchema.safeParse({
      password: newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid password");
      return;
    }
    if (!isSupabaseConfigured()) {
      toast.error("Supabase is not configured.");
      return;
    }

    setUpdatingPassword(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });
    setUpdatingPassword(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password updated successfully.");
  };

  const handleCaptureOfficeLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.");
      return;
    }
    setCapturingGeo(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLat(pos.coords.latitude.toFixed(6));
        setGeoLng(pos.coords.longitude.toFixed(6));
        setCapturingGeo(false);
        toast.success(
          `Captured office coordinates (±${Math.round(pos.coords.accuracy)}m accuracy).`
        );
      },
      (err) => {
        setCapturingGeo(false);
        toast.error(err.message || "Could not get GPS location. Please allow permission.");
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }
    );
  };

  const handleSaveGeofence = async () => {
    const parsedLat = geoLat.trim() === "" ? null : Number(geoLat);
    const parsedLng = geoLng.trim() === "" ? null : Number(geoLng);
    setSavingGeo(true);
    const res = await updateGeofenceSettingsAction({
      enabled: geoEnabled,
      latitude: parsedLat,
      longitude: parsedLng,
      radiusMeters: Number(geoRadius) || 100,
      autoPunch: geoAutoPunch,
      exitGraceMinutes: Number(geoGraceMins) || 5,
    });
    setSavingGeo(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Office geofence settings saved.");
    router.refresh();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Portal Settings</h1>
        <p className="text-sm text-slate-600">
          Configure {isPersonal ? "your personal work schedule, attendance cycle, " : ""}notification
          delivery, and timezone preferences.
        </p>
      </div>

      {isPersonal && (
        <>
          {/* ── Work Schedule Card ─────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#172554]">
                <Clock className="h-4 w-4 text-[#2563EB]" /> Personal Work Schedule &amp;
                Weekly Offs
              </CardTitle>
              <CardDescription>
                Customize your target working hours, grace period, and weekly off days for
                monthly calculations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="personalStart">Target Start Time (IST)</Label>
                  <Input
                    id="personalStart"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="personalClose">Target End Time (IST)</Label>
                  <Input
                    id="personalClose"
                    type="time"
                    value={closeTime}
                    onChange={(e) => setCloseTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="personalHours">Daily Target Hours</Label>
                  <Input
                    id="personalHours"
                    type="number"
                    step="0.5"
                    min="1"
                    max="24"
                    value={dailyHours}
                    onChange={(e) => setDailyHours(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="personalGrace">Grace Period (Minutes)</Label>
                  <Input
                    id="personalGrace"
                    type="number"
                    min="0"
                    max="180"
                    value={graceMins}
                    onChange={(e) => setGraceMins(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Weekly Off Days</Label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((d) => {
                    const active = weeklyOffs.includes(d.idx);
                    return (
                      <button
                        key={d.idx}
                        type="button"
                        onClick={() => toggleWeeklyOff(d.idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#172554] text-white border-[#172554]"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── Attendance Cycle Card ───────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#172554]">
                <CalendarDays className="h-4 w-4 text-[#2563EB]" /> Attendance Cycle
              </CardTitle>
              <CardDescription>
                Choose how your monthly attendance period is counted. The default follows the
                calendar month (1st – 30th/31st). Companies often run cycles like
                26th–25th — select Custom to match yours.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Cycle type toggle */}
              <div className="grid grid-cols-2 gap-3">
                {(["CALENDAR", "CUSTOM"] as AttendanceCycleType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCycleType(type)}
                    className={`rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                      cycleType === type
                        ? "border-[#2563EB] bg-blue-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <p className={`text-sm font-semibold ${cycleType === type ? "text-[#2563EB]" : "text-slate-800"}`}>
                      {type === "CALENDAR" ? "📅 Calendar Month" : "🔄 Custom Cycle"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {type === "CALENDAR"
                        ? "1st to last day of each month"
                        : "Define your own start day (e.g. 26th–25th)"}
                    </p>
                  </button>
                ))}
              </div>

              {/* Custom cycle start day picker */}
              {cycleType === "CUSTOM" && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="space-y-1">
                    <Label htmlFor="cycleStartDay">Cycle Start Day (1–28)</Label>
                    <p className="text-xs text-slate-500">
                      The day of the previous month when your attendance cycle begins.
                      E.g. enter <strong>26</strong> for a 26th–25th cycle.
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <Input
                        id="cycleStartDay"
                        type="number"
                        min="1"
                        max="28"
                        className="w-24"
                        value={cycleStartDay}
                        onChange={(e) => setCycleStartDay(e.target.value)}
                      />
                      {Number(cycleStartDay) >= 1 && Number(cycleStartDay) <= 28 && (
                        <span className="text-sm text-slate-700">
                          → Cycle runs from the{" "}
                          <strong>{ordinal(Number(cycleStartDay))}</strong> to the{" "}
                          <strong>{ordinal(Number(cycleStartDay) - 1)}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Common presets */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-600">Common presets:</p>
                    <div className="flex flex-wrap gap-2">
                      {[21, 24, 25, 26, 27, 28].map((day) => (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setCycleStartDay(String(day))}
                          className={`px-2.5 py-1 rounded-md text-xs border font-medium transition-colors cursor-pointer ${
                            cycleStartDay === String(day)
                              ? "bg-[#2563EB] text-white border-[#2563EB]"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {day}th–{day - 1}th
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Live preview of current cycle */}
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 flex items-start gap-3">
                <Info className="h-4 w-4 text-[#2563EB] mt-0.5 shrink-0" />
                <div className="text-xs text-slate-700 space-y-0.5">
                  <p className="font-semibold text-[#172554]">Current Attendance Period Preview</p>
                  <p>
                    <span className="font-medium">Cycle:</span>{" "}
                    {describeCycle(cycleType, Number(cycleStartDay) || 1)}
                  </p>
                  <p>
                    <span className="font-medium">Current period:</span>{" "}
                    <span className="font-mono text-[#2563EB]">{previewCycle.label}</span>
                  </p>
                  <p className="text-slate-500">
                    Your attendance summary, reports, and calendar views will align to this cycle.
                  </p>
                </div>
              </div>

              <Button onClick={handleSavePersonalSchedule} disabled={savingSchedule}>
                {savingSchedule ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Personal Schedule &amp; Cycle
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      {/* ── Notifications Card ────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-[#172554]">
            <Bell className="h-4 w-4 text-[#2563EB]" /> Notification Preferences
          </CardTitle>
          <CardDescription>
            Receive alerts for attendance entries, reminders, and monthly summaries.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="inApp">In-App Notifications</Label>
              <p className="text-xs text-slate-600 mt-0.5">
                Show updates in the portal notification bell.
              </p>
            </div>
            <Switch id="inApp" checked={inApp} onCheckedChange={setInApp} />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="emailNotif">Email Notifications</Label>
              <p className="text-xs text-slate-600 mt-0.5">
                Receive transactional emails when enabled.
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
                <p className="text-xs text-slate-600">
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

      {/* ── Account Security / Update Password Card ────────────────────────── */}
      <Card id="password">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-[#172554]">
            <KeyRound className="h-4 w-4 text-[#2563EB]" /> Change / Update Password
          </CardTitle>
          <CardDescription>
            Update your login password anytime. Must be at least 8 characters with 1 uppercase
            letter and 1 number.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="settingsNewPassword">New Password</Label>
                <div className="relative">
                  <Input
                    id="settingsNewPassword"
                    type={showNewPassword ? "text" : "password"}
                    placeholder="Min 8 chars, 1 uppercase, 1 number"
                    className="pr-10"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label={showNewPassword ? "Hide password" : "Show password"}
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settingsConfirmPassword">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="settingsConfirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Re-enter new password"
                    className="pr-10"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <Button type="submit" disabled={updatingPassword}>
              {updatingPassword ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ── Office Geofence (Smart Auto Punch) Card ────────────────────────── */}
      <Card id="geofence">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-[#172554]">
            <MapPin className="h-4 w-4 text-[#2563EB]" /> Office Geofence (Smart Auto Punch)
          </CardTitle>
          <CardDescription>
            Automatically punch in when entering your office range and punch out after a grace
            period when leaving (active while the portal is open in your browser).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="geoEnabled">Enable Smart Geofence</Label>
              <p className="text-xs text-slate-600 mt-0.5">
                Track distance to your office and show live range status on the Dashboard.
              </p>
            </div>
            <Switch
              id="geoEnabled"
              checked={geoEnabled}
              onCheckedChange={setGeoEnabled}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                Office Coordinates (GPS)
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCaptureOfficeLocation}
                disabled={capturingGeo}
              >
                {capturingGeo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Crosshair className="h-3.5 w-3.5 text-[#2563EB]" />
                )}
                Use My Current Location
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="geoLat" className="text-xs">
                  Latitude
                </Label>
                <Input
                  id="geoLat"
                  type="number"
                  step="any"
                  placeholder="e.g. 23.022505"
                  value={geoLat}
                  onChange={(e) => setGeoLat(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="geoLng" className="text-xs">
                  Longitude
                </Label>
                <Input
                  id="geoLng"
                  type="number"
                  step="any"
                  placeholder="e.g. 72.571362"
                  value={geoLng}
                  onChange={(e) => setGeoLng(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <Label htmlFor="geoRadius" className="text-xs">
                  Office Radius (meters)
                </Label>
                <select
                  id="geoRadius"
                  value={geoRadius}
                  onChange={(e) => setGeoRadius(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="50">50 m (Tight — outdoor clear sky)</option>
                  <option value="100">100 m (Recommended)</option>
                  <option value="150">150 m (Indoor / Multi-floor)</option>
                  <option value="200">200 m (Large Campus)</option>
                  <option value="300">300 m (Wide Area)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="geoGrace" className="text-xs">
                  Exit Grace Period (minutes)
                </Label>
                <select
                  id="geoGrace"
                  value={geoGraceMins}
                  onChange={(e) => setGeoGraceMins(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="2">2 minutes</option>
                  <option value="5">5 minutes (Recommended)</option>
                  <option value="10">10 minutes</option>
                  <option value="15">15 minutes</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="geoAutoPunch">Automatic Punch-In / Punch-Out</Label>
              <p className="text-xs text-slate-600 mt-0.5">
                When ON, automatically punches in upon entry and punches out after the exit
                grace period. When OFF, only shows a prompt banner to confirm.
              </p>
            </div>
            <Switch
              id="geoAutoPunch"
              checked={geoAutoPunch}
              onCheckedChange={setGeoAutoPunch}
            />
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 flex items-start gap-2">
            <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p>
              <strong>Note:</strong> Because web browsers restrict background GPS when a tab is
              closed or screen is locked, smart geofencing runs actively while this portal is open.
              WFH and Site Visit sessions are never auto-punched out.
            </p>
          </div>

          <Button onClick={handleSaveGeofence} disabled={savingGeo}>
            {savingGeo ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Geofence Settings
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
