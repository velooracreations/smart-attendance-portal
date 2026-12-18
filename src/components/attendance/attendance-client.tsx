"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Clock,
  Loader2,
  PenSquare,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  deletePersonalAttendanceAction,
  saveManualAttendanceAction,
} from "@/lib/actions/attendance-actions";
import { manualAttendanceSchema } from "@/lib/validations/schemas";
import { formatInTimeZone } from "date-fns-tz";
import {
  formatISTDateLabel,
  formatISTTime,
  getISTDayName,
} from "@/lib/calculations/ist-time";
import { formatMinutesToHours } from "@/lib/utils";
import type { AttendanceRecord, AttendanceStatus, GeofenceConfig } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AttendanceStatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { TodayAttendanceWidget } from "@/components/dashboard/today-attendance-widget";

type ManualFormValues = z.infer<typeof manualAttendanceSchema>;

interface AttendanceClientProps {
  todayIST: string;
  records: AttendanceRecord[];
  allowUserEdit: boolean;
  isAdmin: boolean;
  isPersonal: boolean;
  employeeName: string;
  geofenceConfig?: GeofenceConfig | null;
  defaultStartTime?: string;
  defaultEndTime?: string;
}

function isoToISTHHMM(iso: string | null): string {
  if (!iso) return "";
  try {
    return formatInTimeZone(new Date(iso), "Asia/Kolkata", "HH:mm");
  } catch {
    return "";
  }
}

export function AttendanceClient({
  todayIST,
  records,
  allowUserEdit,
  isAdmin,
  isPersonal,
  employeeName,
  geofenceConfig,
  defaultStartTime = "09:30",
  defaultEndTime = "18:30",
}: AttendanceClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(
    null
  );

  const todayRecord =
    records.find((r) => r.attendance_date === todayIST) ?? null;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ManualFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(manualAttendanceSchema) as any,
    defaultValues: {
      attendanceDate: todayIST,
      status: "PRESENT",
      checkInTime: defaultStartTime,
      checkOutTime: defaultEndTime,
      breakMinutes: 0,
      locationText: "",
      remarks: "",
      correctionReason: "",
    },
  });

  const selectedStatus = watch("status");

  const openNewModal = () => {
    setEditingRecord(null);
    reset({
      attendanceDate: todayIST,
      status: "PRESENT",
      checkInTime: defaultStartTime,
      checkOutTime: defaultEndTime,
      breakMinutes: 0,
      locationText: "",
      remarks: "",
      correctionReason: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (rec: AttendanceRecord) => {
    setEditingRecord(rec);
    reset({
      attendanceDate: rec.attendance_date,
      status: rec.status,
      checkInTime: isoToISTHHMM(rec.check_in_at) || defaultStartTime,
      checkOutTime: isoToISTHHMM(rec.check_out_at) || defaultEndTime,
      breakMinutes: rec.break_minutes || 0,
      locationText: rec.location_text || "",
      remarks: rec.remarks || "",
      correctionReason: rec.correction_reason || "",
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: ManualFormValues) => {
    const res = await saveManualAttendanceAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      res.pendingApproval
        ? "Correction request submitted for administrator approval."
        : editingRecord
        ? "Attendance record updated."
        : "Attendance entry saved."
    );
    setModalOpen(false);
    router.refresh();
  };

  const canEdit = isAdmin || isPersonal || allowUserEdit;
  const allowAllStatuses = isAdmin || isPersonal;

  const handleDeletePersonal = async (id: string) => {
    const res = await deletePersonalAttendanceAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Attendance entry deleted.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Daily Attendance</h1>
          <p className="text-sm text-slate-600">
            Track live IST check-in/check-out, split shifts, and manual corrections for{" "}
            <span className="font-medium">{employeeName}</span>.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openNewModal}>
            <Plus className="h-4 w-4" /> Manual Attendance Entry
          </Button>
        )}
      </div>

      <TodayAttendanceWidget
        todayIST={todayIST}
        todayRecord={todayRecord}
        geofenceConfig={geofenceConfig}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-[#172554]">Monthly Attendance Log</CardTitle>
          <CardDescription>
            Duplicate entries per date are prevented automatically. Split work sessions
            aggregate into daily totals.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              No attendance records for this month yet.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-3">Date & Day</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Check-In (IST)</th>
                      <th className="py-3 px-3">Check-Out (IST)</th>
                      <th className="py-3 px-3">Hours</th>
                      <th className="py-3 px-3">Punctuality</th>
                      <th className="py-3 px-3">Entry</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900">
                            {formatISTDateLabel(rec.attendance_date)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {getISTDayName(rec.attendance_date)}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <AttendanceStatusBadge status={rec.status} />
                          {rec.correction_status === "PENDING" && (
                            <span className="block text-[10px] font-medium text-amber-600 mt-1">
                              Correction Pending
                            </span>
                          )}
                          {rec.remarks && (
                            <span className="block text-[11px] text-slate-500 mt-1 max-w-[180px] truncate" title={rec.remarks}>
                              {rec.remarks}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-700">
                          {formatISTTime(rec.check_in_at)}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-700">
                          {formatISTTime(rec.check_out_at)}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-slate-900 font-mono text-xs">
                            {formatMinutesToHours(rec.total_working_minutes)}
                          </span>
                          {rec.sessions && rec.sessions.length > 1 && (
                            <span className="block text-[10px] text-[#2563EB]">
                              {rec.sessions.length} sessions
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          {rec.is_late ? (
                            <Badge variant="warning">
                              Late {rec.late_arrival_minutes}m
                            </Badge>
                          ) : null}
                          {rec.is_early_departure ? (
                            <Badge variant="warning">
                              Early {rec.early_departure_minutes}m
                            </Badge>
                          ) : null}
                          {!rec.is_late && !rec.is_early_departure && (
                            <span className="text-xs text-slate-600">On Time</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="outline">{rec.entry_type}</Badge>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(rec)}
                              >
                                <PenSquare className="h-4 w-4" /> Edit
                              </Button>
                            )}
                            {allowAllStatuses && (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Delete attendance record"
                                className="text-slate-500 hover:text-[#DC2626]"
                                onClick={() => handleDeletePersonal(rec.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {records.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">
                          {formatISTDateLabel(rec.attendance_date)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {getISTDayName(rec.attendance_date)}
                        </p>
                      </div>
                      <AttendanceStatusBadge status={rec.status} />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-lg p-2.5">
                      <div>
                        <p className="text-slate-600">In</p>
                        <p className="font-mono font-medium">
                          {formatISTTime(rec.check_in_at)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">Out</p>
                        <p className="font-mono font-medium">
                          {formatISTTime(rec.check_out_at)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">Total</p>
                        <p className="font-mono font-semibold text-[#2563EB]">
                          {formatMinutesToHours(rec.total_working_minutes)}
                        </p>
                      </div>
                    </div>
                    {canEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => openEditModal(rec)}
                      >
                        <PenSquare className="h-3.5 w-3.5" /> Edit / Correct Entry
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Manual Attendance / Correction Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#2563EB]" />
              {editingRecord ? "Correct Attendance Record" : "Add Manual Attendance"}
            </DialogTitle>
            <DialogDescription>
              All times are interpreted in Asia/Kolkata (IST).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="attendanceDate">Date</Label>
                <Input
                  id="attendanceDate"
                  type="date"
                  readOnly={Boolean(editingRecord)}
                  {...register("attendanceDate")}
                />
                {errors.attendanceDate && (
                  <p className="text-xs text-[#DC2626]">
                    {errors.attendanceDate.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="manualStatus">Attendance Status</Label>
                <Select
                  value={selectedStatus}
                  onValueChange={(v) => setValue("status", v as AttendanceStatus)}
                >
                  <SelectTrigger id="manualStatus" aria-label="Attendance Status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PRESENT">Present</SelectItem>
                    <SelectItem value="HALF_DAY">Half Day</SelectItem>
                    <SelectItem value="WORK_FROM_HOME">Work From Home</SelectItem>
                    <SelectItem value="SITE_VISIT">Site Visit</SelectItem>
                    {allowAllStatuses && (
                      <>
                        <SelectItem value="PAID_LEAVE">Paid Leave</SelectItem>
                        <SelectItem value="UNPAID_LEAVE">Unpaid Leave</SelectItem>
                        <SelectItem value="HOLIDAY">Holiday</SelectItem>
                        <SelectItem value="WEEKLY_OFF">Weekly Off</SelectItem>
                        <SelectItem value="ABSENT">Absent</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="checkInTime">Check-In (IST)</Label>
                <Input id="checkInTime" type="time" {...register("checkInTime")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="checkOutTime">Check-Out (IST)</Label>
                <Input id="checkOutTime" type="time" {...register("checkOutTime")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="breakMinutes">Break (mins)</Label>
                <Input
                  id="breakMinutes"
                  type="number"
                  min={0}
                  max={480}
                  {...register("breakMinutes")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="locationText">Location (Optional)</Label>
              <Input
                id="locationText"
                placeholder="Head Office / Client Site / Home"
                {...register("locationText")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea
                id="remarks"
                placeholder="Work notes or shift details"
                {...register("remarks")}
              />
            </div>

            {editingRecord && !isPersonal && (
              <div className="space-y-1.5">
                <Label htmlFor="correctionReason">Correction Explanation</Label>
                <Textarea
                  id="correctionReason"
                  placeholder="Explain why this attendance record is being corrected..."
                  {...register("correctionReason")}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Attendance
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
