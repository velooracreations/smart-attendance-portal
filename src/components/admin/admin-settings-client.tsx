"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Clock, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  adminSaveAttendancePolicyAction,
  adminSaveOrgSettingsAction,
} from "@/lib/actions/admin-actions";
import type { AttendancePolicy, OrganizationSettings } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileUpload } from "@/components/shared/file-upload";

const WEEKDAYS = [
  { idx: 0, label: "Sun" },
  { idx: 1, label: "Mon" },
  { idx: 2, label: "Tue" },
  { idx: 3, label: "Wed" },
  { idx: 4, label: "Thu" },
  { idx: 5, label: "Fri" },
  { idx: 6, label: "Sat" },
];

export function AdminSettingsClient({
  userId,
  orgSettings,
  policy,
}: {
  userId: string;
  orgSettings: OrganizationSettings;
  policy: AttendancePolicy;
}) {
  const router = useRouter();
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Org state
  const [orgName, setOrgName] = useState(orgSettings.organization_name);
  const [orgLogo, setOrgLogo] = useState<string | null>(
    orgSettings.organization_logo_url
  );
  const [weeklyOffs, setWeeklyOffs] = useState<number[]>(
    orgSettings.weekly_off_days ?? [0]
  );
  const [emailEnabled, setEmailEnabled] = useState(
    orgSettings.email_notifications_enabled
  );
  const [allowPersonalHolidays, setAllowPersonalHolidays] = useState(
    orgSettings.allow_user_personal_holidays
  );
  const [allowUserEdit, setAllowUserEdit] = useState(
    orgSettings.allow_user_attendance_edit
  );
  const [siteVisitCountsAs, setSiteVisitCountsAs] = useState<
    "PRESENT" | "SITE_VISIT"
  >(orgSettings.site_visit_counts_as);

  // Policy state
  const [officeStart, setOfficeStart] = useState(
    policy.office_start_time.slice(0, 5)
  );
  const [officeClose, setOfficeClose] = useState(
    policy.office_close_time.slice(0, 5)
  );
  const [requiredHours, setRequiredHours] = useState(
    String(policy.required_daily_hours)
  );
  const [graceMins, setGraceMins] = useState(
    String(policy.grace_period_minutes)
  );
  const [minFullDay, setMinFullDay] = useState(
    String(policy.min_full_day_hours)
  );
  const [minHalfDay, setMinHalfDay] = useState(
    String(policy.min_half_day_hours)
  );
  const [earlyThreshold, setEarlyThreshold] = useState(
    String(policy.early_departure_threshold_minutes)
  );
  const [overtimeEnabled, setOvertimeEnabled] = useState(
    policy.overtime_enabled
  );
  const [presentUnit, setPresentUnit] = useState(String(policy.present_unit));
  const [halfDayUnit, setHalfDayUnit] = useState(String(policy.half_day_unit));
  const [paidLeaveUnit, setPaidLeaveUnit] = useState(
    String(policy.paid_leave_unit)
  );
  const [unpaidLeaveUnit, setUnpaidLeaveUnit] = useState(
    String(policy.unpaid_leave_unit)
  );
  const [wfhCounts, setWfhCounts] = useState(policy.wfh_counts_as_present);
  const [svCounts, setSvCounts] = useState(policy.site_visit_counts_as_present);

  const toggleWeeklyOff = (idx: number) => {
    setWeeklyOffs((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
    );
  };

  const handleSaveOrg = async () => {
    setSavingOrg(true);
    const res = await adminSaveOrgSettingsAction({
      organizationName: orgName,
      organizationLogoUrl: orgLogo,
      weeklyOffDays: weeklyOffs,
      emailNotificationsEnabled: emailEnabled,
      allowUserPersonalHolidays: allowPersonalHolidays,
      allowUserAttendanceEdit: allowUserEdit,
      siteVisitCountsAs,
    });
    setSavingOrg(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Organization settings updated.");
    router.refresh();
  };

  const handleSavePolicy = async () => {
    setSavingPolicy(true);
    const res = await adminSaveAttendancePolicyAction({
      officeStartTime: officeStart,
      officeCloseTime: officeClose,
      requiredDailyHours: Number(requiredHours),
      gracePeriodMinutes: Number(graceMins),
      minFullDayHours: Number(minFullDay),
      minHalfDayHours: Number(minHalfDay),
      earlyDepartureThresholdMinutes: Number(earlyThreshold),
      overtimeEnabled,
      presentUnit: Number(presentUnit),
      halfDayUnit: Number(halfDayUnit),
      paidLeaveUnit: Number(paidLeaveUnit),
      unpaidLeaveUnit: Number(unpaidLeaveUnit),
      wfhCountsAsPresent: wfhCounts,
      siteVisitCountsAsPresent: svCounts,
    });
    setSavingPolicy(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Attendance & calculation policy updated.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">
          Organization & Policy Settings
        </h1>
        <p className="text-sm text-slate-600">
          Configure office timings, grace periods, weekly offs, and monthly calculation
          units.
        </p>
      </div>

      {/* Organization Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#172554]">
            <Building2 className="h-5 w-5 text-[#2563EB]" /> Organization Configuration
          </CardTitle>
          <CardDescription>
            Controls branding, weekly off schedule, and employee self-service permissions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="orgName">Organization Name</Label>
              <Input
                id="orgName"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svClassification">Site Visit Attendance Classification</Label>
              <Select
                value={siteVisitCountsAs}
                onValueChange={(v) =>
                  setSiteVisitCountsAs(v as "PRESENT" | "SITE_VISIT")
                }
              >
                <SelectTrigger id="svClassification" aria-label="Site Visit Attendance Classification">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SITE_VISIT">Record as SITE VISIT</SelectItem>
                  <SelectItem value="PRESENT">Record as PRESENT</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Organization Logo</Label>
            <FileUpload
              userId={userId}
              folder="org"
              bucket="org-assets"
              value={orgLogo}
              onUploaded={setOrgLogo}
              label="Upload Organization Logo"
              allowCamera={false}
            />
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

          <div className="grid sm:grid-cols-3 gap-3 pt-2">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <Label htmlFor="emailEnabled" className="text-xs">
                Email Notifications
              </Label>
              <Switch
                id="emailEnabled"
                checked={emailEnabled}
                onCheckedChange={setEmailEnabled}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <Label htmlFor="allowPersonalHol" className="text-xs">
                Allow Personal Holidays
              </Label>
              <Switch
                id="allowPersonalHol"
                checked={allowPersonalHolidays}
                onCheckedChange={setAllowPersonalHolidays}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <Label htmlFor="allowUserEdit" className="text-xs">
                Allow User Attendance Edit
              </Label>
              <Switch
                id="allowUserEdit"
                checked={allowUserEdit}
                onCheckedChange={setAllowUserEdit}
              />
            </div>
          </div>

          <Button onClick={handleSaveOrg} disabled={savingOrg}>
            {savingOrg ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Organization Settings
          </Button>
        </CardContent>
      </Card>

      {/* Attendance & Calculation Policy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#172554]">
            <Clock className="h-5 w-5 text-[#2563EB]" /> Attendance & Calculation Policy
            (IST)
          </CardTitle>
          <CardDescription>
            Customize office hours, late arrival grace period, half-day thresholds, and
            attendance percentage units.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <Label htmlFor="officeStart">Office Start (IST)</Label>
              <Input
                id="officeStart"
                type="time"
                value={officeStart}
                onChange={(e) => setOfficeStart(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="officeClose">Office Close (IST)</Label>
              <Input
                id="officeClose"
                type="time"
                value={officeClose}
                onChange={(e) => setOfficeClose(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="graceMins">Grace Period (Mins)</Label>
              <Input
                id="graceMins"
                type="number"
                value={graceMins}
                onChange={(e) => setGraceMins(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="earlyThreshold">Early Leave Threshold (Mins)</Label>
              <Input
                id="earlyThreshold"
                type="number"
                value={earlyThreshold}
                onChange={(e) => setEarlyThreshold(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="requiredHours">Required Daily Hours</Label>
              <Input
                id="requiredHours"
                type="number"
                step="0.5"
                value={requiredHours}
                onChange={(e) => setRequiredHours(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="minFullDay">Min Full-Day Hours</Label>
              <Input
                id="minFullDay"
                type="number"
                step="0.5"
                value={minFullDay}
                onChange={(e) => setMinFullDay(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="minHalfDay">Min Half-Day Hours</Label>
              <Input
                id="minHalfDay"
                type="number"
                step="0.5"
                value={minHalfDay}
                onChange={(e) => setMinHalfDay(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <Label htmlFor="presentUnit">Present Unit</Label>
              <Input
                id="presentUnit"
                type="number"
                step="0.25"
                value={presentUnit}
                onChange={(e) => setPresentUnit(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="halfDayUnit">Half-Day Unit</Label>
              <Input
                id="halfDayUnit"
                type="number"
                step="0.25"
                value={halfDayUnit}
                onChange={(e) => setHalfDayUnit(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="paidLeaveUnit">Paid Leave Unit</Label>
              <Input
                id="paidLeaveUnit"
                type="number"
                step="0.25"
                value={paidLeaveUnit}
                onChange={(e) => setPaidLeaveUnit(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="unpaidLeaveUnit">Unpaid Leave Unit (Tracking)</Label>
              <Input
                id="unpaidLeaveUnit"
                type="number"
                step="0.25"
                value={unpaidLeaveUnit}
                onChange={(e) => setUnpaidLeaveUnit(e.target.value)}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 pt-2">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <Label htmlFor="overtimeToggle" className="text-xs">
                Enable Overtime Calculation
              </Label>
              <Switch
                id="overtimeToggle"
                checked={overtimeEnabled}
                onCheckedChange={setOvertimeEnabled}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <Label htmlFor="wfhToggle" className="text-xs">
                WFH Counts as Present
              </Label>
              <Switch
                id="wfhToggle"
                checked={wfhCounts}
                onCheckedChange={setWfhCounts}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <Label htmlFor="svToggle" className="text-xs">
                Site Visit Counts as Present
              </Label>
              <Switch
                id="svToggle"
                checked={svCounts}
                onCheckedChange={setSvCounts}
              />
            </div>
          </div>

          <Button variant="navy" onClick={handleSavePolicy} disabled={savingPolicy}>
            {savingPolicy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Attendance Policy
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
