"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Briefcase, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  deletePendingLeaveAction,
  submitLeaveAction,
} from "@/lib/actions/leave-actions";
import { leaveApplicationSchema } from "@/lib/validations/schemas";
import { formatISTDateLabel } from "@/lib/calculations/ist-time";
import type { LeaveApplication } from "@/types/portal";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApprovalStatusBadge } from "@/components/ui/status-badge";
import { FileUpload } from "@/components/shared/file-upload";
import { DocumentViewerLink } from "@/components/shared/document-viewer-link";

type LeaveFormValues = z.infer<typeof leaveApplicationSchema>;

interface LeavesClientProps {
  userId: string;
  todayIST: string;
  leaves: LeaveApplication[];
  isPersonal: boolean;
}

export function LeavesClient({
  userId,
  todayIST,
  leaves,
  isPersonal,
}: LeavesClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeaveFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(leaveApplicationSchema) as any,
    defaultValues: {
      leaveType: "CASUAL",
      fromDate: todayIST,
      toDate: todayIST,
      durationType: "FULL_DAY",
      reason: "",
      attachmentPath: null,
    },
  });

  const handleQuickPreset = (type: "FULL" | "HALF" | "SHORT" | "EARLY") => {
    if (type === "FULL") {
      setValue("leaveType", "CASUAL");
      setValue("durationType", "FULL_DAY");
    } else if (type === "HALF") {
      setValue("leaveType", "HALF_DAY");
      setValue("durationType", "HALF_DAY");
      setValue("toDate", watch("fromDate"));
    } else if (type === "SHORT") {
      setValue("leaveType", "SHORT_LEAVE");
      setValue("durationType", "SHORT_LEAVE");
      setValue("toDate", watch("fromDate"));
      if (!watch("reason")) {
        setValue("reason", "Short personal leave (1-2 hours)");
      }
    } else if (type === "EARLY") {
      setValue("leaveType", "EARLY_LEAVE");
      setValue("durationType", "SHORT_LEAVE");
      setValue("toDate", watch("fromDate"));
      if (!watch("reason")) {
        setValue("reason", "Early departure for personal/health errand");
      }
    }
  };

  const leaveType = watch("leaveType");
  const durationType = watch("durationType");
  const attachmentPath = watch("attachmentPath");

  const onSubmit = async (values: LeaveFormValues) => {
    const res = await submitLeaveAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      isPersonal
        ? "Personal leave recorded."
        : "Leave application submitted for approval."
    );
    reset();
    setShowForm(false);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    const res = await deletePendingLeaveAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Pending leave application withdrawn.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Leave Management</h1>
          <p className="text-sm text-slate-600">
            {isPersonal
              ? "Log your personal Casual, Sick, Paid, Unpaid, or Half-Day leaves directly."
              : "Apply for Casual, Sick, Paid, Unpaid, Emergency, or Half-Day leaves. Only approved leaves count toward monthly attendance."}
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          <Plus className="h-4 w-4" />{" "}
          {showForm ? "Close Form" : isPersonal ? "Record Leave" : "Apply for Leave"}
        </Button>
      </div>

      {showForm && (
        <Card className="border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#172554]">
              <Briefcase className="h-5 w-5 text-[#2563EB]" /> New Leave Application
            </CardTitle>
            <CardDescription>
              Submit leave details for administrator review.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Quick Type Selection Presets */}
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">Quick Select Option:</Label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={leaveType === "CASUAL" && durationType === "FULL_DAY" ? "navy" : "outline"}
                    size="sm"
                    onClick={() => handleQuickPreset("FULL")}
                  >
                    Full Day Leave
                  </Button>
                  <Button
                    type="button"
                    variant={leaveType === "HALF_DAY" || durationType === "HALF_DAY" ? "navy" : "outline"}
                    size="sm"
                    onClick={() => handleQuickPreset("HALF")}
                  >
                    Half Day Leave
                  </Button>
                  <Button
                    type="button"
                    variant={leaveType === "SHORT_LEAVE" ? "navy" : "outline"}
                    size="sm"
                    className="border-blue-300 text-blue-700 hover:bg-blue-50"
                    onClick={() => handleQuickPreset("SHORT")}
                  >
                    ⏱️ Short Leave (1–3 Hours)
                  </Button>
                  <Button
                    type="button"
                    variant={leaveType === "EARLY_LEAVE" ? "navy" : "outline"}
                    size="sm"
                    className="border-amber-300 text-amber-800 hover:bg-amber-50"
                    onClick={() => handleQuickPreset("EARLY")}
                  >
                    🚪 Early Leave (Early Exit)
                  </Button>
                </div>
              </div>

              {(leaveType === "SHORT_LEAVE" || leaveType === "EARLY_LEAVE") && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                  <strong>
                    {leaveType === "SHORT_LEAVE" ? "Short Leave:" : "Early Leave:"}
                  </strong>{" "}
                  {leaveType === "SHORT_LEAVE"
                    ? "Covers a short step-out (1–3 hours) during the workday. Your attendance for the rest of the day is preserved."
                    : "Records permission to leave office prior to your scheduled closing time without triggering an unexcused absence."}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="leaveType">Leave Type</Label>
                  <Select
                    value={leaveType}
                    onValueChange={(v) => {
                      const lt = v as LeaveFormValues["leaveType"];
                      setValue("leaveType", lt);
                      if (lt === "SHORT_LEAVE" || lt === "EARLY_LEAVE") {
                        setValue("durationType", "SHORT_LEAVE");
                        setValue("toDate", watch("fromDate"));
                      }
                    }}
                  >
                    <SelectTrigger id="leaveType" aria-label="Leave Type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASUAL">Casual Leave</SelectItem>
                      <SelectItem value="SICK">Sick Leave</SelectItem>
                      <SelectItem value="PAID">Paid Leave</SelectItem>
                      <SelectItem value="UNPAID">Unpaid Leave</SelectItem>
                      <SelectItem value="EMERGENCY">Emergency Leave</SelectItem>
                      <SelectItem value="HALF_DAY">Half-Day Leave</SelectItem>
                      <SelectItem value="SHORT_LEAVE">⏱️ Short Leave (1–3 Hours)</SelectItem>
                      <SelectItem value="EARLY_LEAVE">🚪 Early Leave (Early Departure)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="durationType">Duration</Label>
                  <Select
                    value={durationType}
                    onValueChange={(v) =>
                      setValue("durationType", v as "FULL_DAY" | "HALF_DAY" | "SHORT_LEAVE")
                    }
                  >
                    <SelectTrigger id="durationType" aria-label="Duration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FULL_DAY">Full Day</SelectItem>
                      <SelectItem value="HALF_DAY">Half Day</SelectItem>
                      <SelectItem value="SHORT_LEAVE">Short Leave / Hourly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fromDate">From Date</Label>
                  <Input id="fromDate" type="date" {...register("fromDate")} />
                  {errors.fromDate && (
                    <p className="text-xs text-[#DC2626]">{errors.fromDate.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="toDate">To Date</Label>
                  <Input id="toDate" type="date" {...register("toDate")} />
                  {errors.toDate && (
                    <p className="text-xs text-[#DC2626]">{errors.toDate.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reason">Reason</Label>
                <Textarea
                  id="reason"
                  placeholder="Describe the reason for your leave..."
                  {...register("reason")}
                />
                {errors.reason && (
                  <p className="text-xs text-[#DC2626]">{errors.reason.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Supporting Document (Optional)</Label>
                <FileUpload
                  userId={userId}
                  folder="leaves"
                  value={attachmentPath}
                  onUploaded={(path) => setValue("attachmentPath", path)}
                  label="Attach Medical / Supporting Doc"
                  allowCamera={false}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit Leave Request
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-[#172554]">My Leave Applications</CardTitle>
          <CardDescription>
            Pending requests are excluded from approved leave counts until reviewed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leaves.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              No leave applications found.
            </div>
          ) : (
            <div className="space-y-3">
              {leaves.map((leave) => (
                <div
                  key={leave.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        {leave.leave_type.replaceAll("_", " ")} Leave
                      </span>
                      <span className="text-xs text-slate-500">
                        ({leave.total_days} {leave.total_days === 1 ? "day" : "days"} ·{" "}
                        {leave.duration_type.replaceAll("_", " ")})
                      </span>
                      <ApprovalStatusBadge status={leave.status} />
                    </div>
                    <p className="text-xs font-medium text-[#2563EB]">
                      {formatISTDateLabel(leave.from_date)} →{" "}
                      {formatISTDateLabel(leave.to_date)}
                    </p>
                    <p className="text-xs text-slate-600">{leave.reason}</p>
                    {leave.attachment_path && (
                      <div className="pt-1">
                        <DocumentViewerLink
                          path={leave.attachment_path}
                          label="View Supporting Doc"
                        />
                      </div>
                    )}
                    {leave.review_remarks && (
                      <p className="text-xs text-slate-500 italic">
                        Admin Note: {leave.review_remarks}
                      </p>
                    )}
                  </div>

                  {(leave.status === "PENDING" || isPersonal) && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-[#DC2626] border-red-200 hover:bg-red-50 self-start sm:self-center"
                      onClick={() => handleDelete(leave.id)}
                    >
                      <Trash2 className="h-4 w-4" /> {isPersonal ? "Delete" : "Withdraw"}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
