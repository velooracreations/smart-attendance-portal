"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { adminReviewExpenseAction } from "@/lib/actions/admin-actions";
import { formatISTDateLabel } from "@/lib/calculations/ist-time";
import { formatCurrencyINR } from "@/lib/utils";
import type { ExpenseRecord } from "@/types/portal";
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
import { Badge } from "@/components/ui/badge";
import { DocumentViewerLink } from "@/components/shared/document-viewer-link";

export function AdminExpensesClient({ expenses }: { expenses: ExpenseRecord[] }) {
  const router = useRouter();
  const [remarksById, setRemarksById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDecision = async (
    expenseId: string,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(expenseId);
    const res = await adminReviewExpenseAction({
      expenseId,
      decision,
      remarks: remarksById[expenseId],
    });
    setBusyId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Expense ${decision.toLowerCase()}.`);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Expense Approvals</h1>
        <p className="text-sm text-slate-600">
          Review employee travel expenses, verify descriptions, and approve or reject
          reimbursements.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-[#172554]">
            All Expense Claims ({expenses.length})
          </CardTitle>
          <CardDescription>
            Approved expenses are reflected in monthly financial summaries.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {expenses.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No expense claims submitted yet.
            </p>
          ) : (
            expenses.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {ex.profile?.full_name || "Employee"}
                    </span>
                    <Badge variant="outline">{ex.category}</Badge>
                    <span className="font-bold text-[#172554]">
                      {formatCurrencyINR(ex.amount)}
                    </span>
                    <ApprovalStatusBadge status={ex.approval_status} />
                  </div>
                  <p className="text-xs text-slate-700">{ex.description}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatISTDateLabel(ex.expense_date)} ·{" "}
                    {ex.payment_method.replaceAll("_", " ")}
                  </p>
                  {ex.receipt_path && (
                    <div className="pt-1">
                      <DocumentViewerLink
                        path={ex.receipt_path}
                        label="Inspect Receipt"
                      />
                    </div>
                  )}
                </div>

                {ex.approval_status === "PENDING" ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <Input
                      aria-label={`Review remarks for ${ex.profile?.full_name || "employee"}`}
                      placeholder="Review remarks..."
                      value={remarksById[ex.id] ?? ""}
                      onChange={(e) =>
                        setRemarksById((prev) => ({
                          ...prev,
                          [ex.id]: e.target.value,
                        }))
                      }
                      className="sm:w-48 h-9 text-xs"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="success"
                        disabled={busyId === ex.id}
                        onClick={() => handleDecision(ex.id, "APPROVED")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busyId === ex.id}
                        onClick={() => handleDecision(ex.id, "REJECTED")}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                ) : (
                  ex.review_remarks && (
                    <p className="text-xs text-slate-500 italic">
                      Note: {ex.review_remarks}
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
