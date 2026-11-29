"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loader2, Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  createExpenseRecordAction,
  deletePendingExpenseAction,
} from "@/lib/actions/travel-actions";
import { expenseRecordSchema } from "@/lib/validations/schemas";
import { formatISTDateLabel } from "@/lib/calculations/ist-time";
import { formatCurrencyINR } from "@/lib/utils";
import type {
  ExpenseCategory,
  ExpenseRecord,
  PaymentMethod,
  TravelRecord,
} from "@/types/portal";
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
import { Badge } from "@/components/ui/badge";
import { FileUpload } from "@/components/shared/file-upload";
import { DocumentViewerLink } from "@/components/shared/document-viewer-link";

type ExpenseFormValues = z.infer<typeof expenseRecordSchema>;

interface ExpensesClientProps {
  userId: string;
  todayIST: string;
  expenses: ExpenseRecord[];
  travels: TravelRecord[];
  isPersonal: boolean;
}

export function ExpensesClient({
  userId,
  todayIST,
  expenses,
  travels,
  isPersonal,
}: ExpensesClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(expenseRecordSchema) as any,
    defaultValues: {
      expenseDate: todayIST,
      category: "FUEL",
      amount: 0,
      description: "",
      travelRecordId: "",
      receiptPath: null,
      paymentMethod: "UPI",
    },
  });

  const category = watch("category");
  const paymentMethod = watch("paymentMethod");
  const travelRecordId = watch("travelRecordId") || "";
  const receiptPath = watch("receiptPath");

  const stats = useMemo(() => {
    const todayTotal = expenses
      .filter((e) => e.expense_date === todayIST)
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);

    const currentMonthPrefix = todayIST.slice(0, 7);
    const monthExpenses = expenses.filter((e) =>
      e.expense_date.startsWith(currentMonthPrefix)
    );
    const monthTotal = monthExpenses.reduce(
      (acc, e) => acc + Number(e.amount || 0),
      0
    );
    const approvedTotal = monthExpenses
      .filter((e) => e.approval_status === "APPROVED")
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const pendingTotal = monthExpenses
      .filter((e) => e.approval_status === "PENDING")
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);

    const byCat = new Map<string, number>();
    for (const e of monthExpenses) {
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount || 0));
    }

    const chartData = Array.from(byCat.entries()).map(([cat, total]) => ({
      category: cat,
      amount: Number(total.toFixed(2)),
    }));

    return { todayTotal, monthTotal, approvedTotal, pendingTotal, chartData };
  }, [expenses, todayIST]);

  const onSubmit = async (values: ExpenseFormValues) => {
    const res = await createExpenseRecordAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      isPersonal ? "Personal expense recorded." : "Expense submitted for approval."
    );
    reset();
    setShowForm(false);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    const res = await deletePendingExpenseAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Pending expense deleted.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Travel Expenses</h1>
          <p className="text-sm text-slate-600">
            Submit fuel, food, accommodation, parking, toll, and transport receipts.
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          <Plus className="h-4 w-4" /> {showForm ? "Close Form" : "Add Expense"}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Today&apos;s Expenses</p>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {formatCurrencyINR(stats.todayTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">This Month Total</p>
            <p className="text-xl font-bold text-[#2563EB] mt-1">
              {formatCurrencyINR(stats.monthTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Approved (Month)</p>
            <p className="text-xl font-bold text-[#16A34A] mt-1">
              {formatCurrencyINR(stats.approvedTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-600">Pending Approval</p>
            <p className="text-xl font-bold text-amber-700 mt-1">
              {formatCurrencyINR(stats.pendingTotal)}
            </p>
          </CardContent>
        </Card>
      </div>

      {showForm && (
        <Card className="border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#172554]">
              <Receipt className="h-5 w-5 text-[#2563EB]" /> Submit Travel Expense
            </CardTitle>
            <CardDescription>
              Attach a receipt photograph or PDF for admin verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="expenseDate">Expense Date</Label>
                  <Input id="expenseDate" type="date" {...register("expenseDate")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="expenseCategory">Category</Label>
                  <Select
                    value={category}
                    onValueChange={(v) => setValue("category", v as ExpenseCategory)}
                  >
                    <SelectTrigger id="expenseCategory" aria-label="Category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FUEL">Fuel</SelectItem>
                      <SelectItem value="FOOD">Food</SelectItem>
                      <SelectItem value="ACCOMMODATION">Accommodation</SelectItem>
                      <SelectItem value="TRANSPORTATION">Transportation</SelectItem>
                      <SelectItem value="PARKING">Parking</SelectItem>
                      <SelectItem value="TOLL">Toll</SelectItem>
                      <SelectItem value="OTHER">Other Expenses</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="amount">Amount (INR)</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    min="1"
                    {...register("amount")}
                  />
                  {errors.amount && (
                    <p className="text-xs text-[#DC2626]">{errors.amount.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="paymentMethod">Payment Method</Label>
                  <Select
                    value={paymentMethod}
                    onValueChange={(v) =>
                      setValue("paymentMethod", v as PaymentMethod)
                    }
                  >
                    <SelectTrigger id="paymentMethod" aria-label="Payment Method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UPI">UPI</SelectItem>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="CARD">Personal Card</SelectItem>
                      <SelectItem value="CORPORATE_CARD">Corporate Card</SelectItem>
                      <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="relatedTravel">Related Travel Record (Optional)</Label>
                <Select
                  value={travelRecordId || "NONE"}
                  onValueChange={(v) =>
                    setValue("travelRecordId", v === "NONE" ? "" : v)
                  }
                >
                  <SelectTrigger id="relatedTravel" aria-label="Related Travel Record">
                    <SelectValue placeholder="Link to travel entry" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">None</SelectItem>
                    {travels.map((tr) => (
                      <SelectItem key={tr.id} value={tr.id}>
                        {tr.travel_date} · {tr.starting_location} → {tr.destination}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Petrol refill for Pune client visit / Highway toll..."
                  {...register("description")}
                />
                {errors.description && (
                  <p className="text-xs text-[#DC2626]">
                    {errors.description.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Receipt Photo / Document</Label>
                <FileUpload
                  userId={userId}
                  folder="expenses"
                  value={receiptPath}
                  onUploaded={(path) => setValue("receiptPath", path)}
                  label="Upload Receipt"
                  allowCamera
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
                  Submit Expense
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Category Analysis + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base text-[#172554]">
              Category-Wise Analysis (This Month)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.chartData.length === 0 ? (
              <p className="text-sm text-slate-500 py-12 text-center">
                No expenses recorded this month yet.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.chartData}
                    margin={{ top: 10, right: 8, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip
                      formatter={(value) => [
                        formatCurrencyINR(Number(value ?? 0)),
                        "Amount",
                      ]}
                    />
                    <Bar dataKey="amount" fill="#172554" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base text-[#172554]">
              Expense History ({expenses.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {expenses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                No expenses submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {expenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{ex.category}</Badge>
                        <span className="font-bold text-slate-900">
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
                            label="View Receipt"
                          />
                        </div>
                      )}
                      {ex.review_remarks && (
                        <p className="text-[11px] text-slate-500 italic">
                          Admin note: {ex.review_remarks}
                        </p>
                      )}
                    </div>

                    {(ex.approval_status === "PENDING" || isPersonal) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-slate-500 hover:text-[#DC2626] self-end sm:self-center"
                        onClick={() => handleDelete(ex.id)}
                      >
                        <Trash2 className="h-4 w-4" /> Remove
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
