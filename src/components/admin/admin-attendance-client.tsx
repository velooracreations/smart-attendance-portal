"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { AlertTriangle, Check, Plus, UserX } from "lucide-react";
import { toast } from "sonner";
import { adminUpsertAttendanceAction } from "@/lib/actions/admin-actions";
import { formatISTTime } from "@/lib/calculations/ist-time";
import { formatMinutesToHours } from "@/lib/utils";
import type {
  AttendanceRecord,
  AttendanceStatus,
  Profile,
} from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { AttendanceStatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminAttendanceClientProps {
  selectedDate: string;
  employees: Profile[];
  records: AttendanceRecord[];
}

export function AdminAttendanceClient({
  selectedDate,
  employees,
  records,
}: AdminAttendanceClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [targetUserId, setTargetUserId] = useState(employees[0]?.id ?? "");
  const [status, setStatus] = useState<AttendanceStatus>("PRESENT");
  const [checkInTime, setCheckInTime] = useState("09:30");
  const [checkOutTime, setCheckOutTime] = useState("18:30");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  const recordByUser = new Map(records.map((r) => [r.user_id, r]));
  const missingEmployees = employees.filter(
    (e) => e.is_active && !recordByUser.has(e.id)
  );
  const lateRecords = records.filter((r) => r.is_late);
  const earlyRecords = records.filter((r) => r.is_early_departure);

  const toISTTimeInput = (iso: string | null | undefined, fallback: string) => {
    if (!iso) return fallback;
    try {
      return formatInTimeZone(new Date(iso), "Asia/Kolkata", "HH:mm");
    } catch {
      return fallback;
    }
  };

  const openModalForUser = (uid: string, existing?: AttendanceRecord) => {
    setTargetUserId(uid);
    setStatus(existing?.status ?? "PRESENT");
    setCheckInTime(toISTTimeInput(existing?.check_in_at, "09:30"));
    setCheckOutTime(toISTTimeInput(existing?.check_out_at, "18:30"));
    setRemarks(existing?.remarks ?? "");
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!targetUserId) return;
    setSaving(true);
    const res = await adminUpsertAttendanceAction({
      targetUserId,
      attendanceDate: selectedDate,
      status,
      checkInTime: checkInTime || null,
      checkOutTime: checkOutTime || null,
      remarks: remarks || null,
      approveCorrection: true,
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Attendance updated.");
    setModalOpen(false);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">
            Attendance Administration
          </h1>
          <p className="text-sm text-slate-600">
            Review organization attendance, spot missing logs, and approve corrections.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Filter attendance date"
            value={selectedDate}
            onChange={(e) =>
              router.push(`/admin/attendance?date=${e.target.value}`)
            }
            className="w-auto"
          />
          <Button onClick={() => openModalForUser(employees[0]?.id ?? "")}>
            <Plus className="h-4 w-4" /> Add / Correct
          </Button>
        </div>
      </div>

      {/* Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-600">Missing Records ({selectedDate})</p>
              <p className="text-2xl font-bold text-red-700 mt-1">
                {missingEmployees.length}
              </p>
            </div>
            <UserX className="h-6 w-6 text-red-700" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-600">Late Arrivals</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {lateRecords.length}
              </p>
            </div>
            <AlertTriangle className="h-6 w-6 text-amber-700" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Early Departures</p>
              <p className="text-2xl font-bold text-orange-600 mt-1">
                {earlyRecords.length}
              </p>
            </div>
            <AlertTriangle className="h-6 w-6 text-orange-600" />
          </CardContent>
        </Card>
      </div>

      {/* Daily All-Employee Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base text-[#172554]">
            Employee Attendance — {selectedDate}
          </CardTitle>
          <CardDescription>
            Active employees without an entry appear as Missing so administrators can add
            or reconcile attendance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {employees.map((emp) => {
            const rec = recordByUser.get(emp.id);
            return (
              <div
                key={emp.id}
                className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {emp.full_name}
                    </span>
                    <Badge variant="outline">{emp.employee_id || "EMP"}</Badge>
                    {rec ? (
                      <AttendanceStatusBadge status={rec.status} />
                    ) : (
                      <Badge variant="danger">Missing Entry</Badge>
                    )}
                    {rec?.correction_status === "PENDING" && (
                      <Badge variant="warning">Correction Requested</Badge>
                    )}
                  </div>
                  {rec && (
                    <p className="text-xs text-slate-600 font-mono">
                      In: {formatISTTime(rec.check_in_at)} · Out:{" "}
                      {formatISTTime(rec.check_out_at)} ·{" "}
                      {formatMinutesToHours(rec.total_working_minutes)}
                      {rec.is_late ? ` · Late ${rec.late_arrival_minutes}m` : ""}
                      {rec.is_early_departure
                        ? ` · Early ${rec.early_departure_minutes}m`
                        : ""}
                    </p>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openModalForUser(emp.id, rec)}
                >
                  <Check className="h-3.5 w-3.5" />
                  {rec ? "Correct / Approve" : "Mark Attendance"}
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Admin Attendance Override ({selectedDate})</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="space-y-1">
              <Label htmlFor="adminAttEmp">Employee</Label>
              <Select value={targetUserId} onValueChange={setTargetUserId}>
                <SelectTrigger id="adminAttEmp" aria-label="Employee">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_id || "EMP"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="adminAttStatus">Status</Label>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as AttendanceStatus)}
              >
                <SelectTrigger id="adminAttStatus" aria-label="Status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PRESENT">Present</SelectItem>
                  <SelectItem value="HALF_DAY">Half Day</SelectItem>
                  <SelectItem value="WORK_FROM_HOME">Work From Home</SelectItem>
                  <SelectItem value="SITE_VISIT">Site Visit</SelectItem>
                  <SelectItem value="PAID_LEAVE">Paid Leave</SelectItem>
                  <SelectItem value="UNPAID_LEAVE">Unpaid Leave</SelectItem>
                  <SelectItem value="HOLIDAY">Holiday</SelectItem>
                  <SelectItem value="WEEKLY_OFF">Weekly Off</SelectItem>
                  <SelectItem value="ABSENT">Absent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="adminAttIn">Check-In (IST)</Label>
                <Input
                  id="adminAttIn"
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="adminAttOut">Check-Out (IST)</Label>
                <Input
                  id="adminAttOut"
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="adminAttRemarks">Admin Remarks</Label>
              <Input
                id="adminAttRemarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Reason for admin entry / correction approval"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button disabled={saving} onClick={handleSave}>
                {saving ? "Saving..." : "Save & Approve"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
