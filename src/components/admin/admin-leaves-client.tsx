"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { adminReviewLeaveAction } from "@/lib/actions/admin-actions";
import { formatISTDateLabel } from "@/lib/calculations/ist-time";
import type { LeaveApplication } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApprovalStatusBadge } from "@/components/ui/status-badge";
import { DocumentViewerLink } from "@/components/shared/document-viewer-link";

export function AdminLeavesClient({ leaves }: { leaves: LeaveApplication[] }) {
  const router = useRouter();
  const [remarksById, setRemarksById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDecision = async (
    leaveId: string,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(leaveId);
    const res = await adminReviewLeaveAction({
      leaveId,
      decision,
      remarks: remarksById[leaveId],
    });
    setBusyId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Leave application ${decision.toLowerCase()}.`);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Leave Approvals</h1>
        <p className="text-sm text-slate-600">
          Approve or reject employee leave requests. Approved leaves automatically feed
          into the Monthly Calculation Engine.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-[#172554]">
            All Leave Applications ({leaves.length})
          </CardTitle>
          <CardDescription>
            Pending applications appear first for quick action.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {leaves.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No leave requests found.
            </p>
          ) : (
            leaves.map((leave) => (
              <div
                key={leave.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {leave.profile?.full_name || "Employee"}
                    </span>
                    <span className="text-xs text-slate-500">
                      ({leave.profile?.employee_id || "EMP"})
                    </span>
                    <ApprovalStatusBadge status={leave.status} />
                  </div>
                  <p className="text-xs font-medium text-[#2563EB]">
                    {leave.leave_type} · {formatISTDateLabel(leave.from_date)} →{" "}
                    {formatISTDateLabel(leave.to_date)} ({leave.total_days}d)
                  </p>
                  <p className="text-xs text-slate-600">{leave.reason}</p>
                  {leave.attachment_path && (
                    <div className="pt-1">
                      <DocumentViewerLink
                        path={leave.attachment_path}
                        label="Inspect Attachment"
                      />
                    </div>
                  )}
                </div>

                {leave.status === "PENDING" ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <Input
                      aria-label={`Review remarks for ${leave.profile?.full_name || "employee"}`}
                      placeholder="Optional remarks..."
                      value={remarksById[leave.id] ?? ""}
                      onChange={(e) =>
                        setRemarksById((prev) => ({
                          ...prev,
                          [leave.id]: e.target.value,
                        }))
                      }
                      className="sm:w-48 h-9 text-xs"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="success"
                        disabled={busyId === leave.id}
                        onClick={() => handleDecision(leave.id, "APPROVED")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busyId === leave.id}
                        onClick={() => handleDecision(leave.id, "REJECTED")}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                ) : (
                  leave.review_remarks && (
                    <p className="text-xs text-slate-500 italic">
                      Note: {leave.review_remarks}
                    </p>
                  )
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
