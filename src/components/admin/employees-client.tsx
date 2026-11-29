"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Search, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import {
  adminToggleUserActiveAction,
  adminUpdateEmployeeIdAction,
} from "@/lib/actions/admin-actions";
import type { Profile } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export function EmployeesClient({ employees }: { employees: Profile[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    "ALL"
  );
  const [editing, setEditing] = useState<Profile | null>(null);
  const [empIdInput, setEmpIdInput] = useState("");
  const [deptInput, setDeptInput] = useState("");
  const [desigInput, setDesigInput] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (statusFilter === "ACTIVE" && !e.is_active) return false;
      if (statusFilter === "INACTIVE" && e.is_active) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.full_name.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          (e.employee_id ?? "").toLowerCase().includes(q) ||
          (e.department ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, search, statusFilter]);

  const handleToggleActive = async (emp: Profile) => {
    const res = await adminToggleUserActiveAction(emp.id, !emp.is_active);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `${emp.full_name} ${!emp.is_active ? "activated" : "deactivated"}.`
    );
    router.refresh();
  };

  const handleSaveMeta = async () => {
    if (!editing) return;
    setSaving(true);
    const res = await adminUpdateEmployeeIdAction(
      editing.id,
      empIdInput,
      deptInput,
      desigInput
    );
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Employee metadata updated.");
    setEditing(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Employee Management</h1>
        <p className="text-sm text-slate-600">
          Search employees, assign Employee IDs, activate/deactivate accounts, and
          inspect individual monthly reports.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
            <Input
              aria-label="Search employees"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, Employee ID, department..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) =>
              setStatusFilter(v as "ALL" | "ACTIVE" | "INACTIVE")
            }
          >
            <SelectTrigger aria-label="Filter employees by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active Only</SelectItem>
              <SelectItem value="INACTIVE">Deactivated Only</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-[#172554]">
            Registered Users ({filtered.length})
          </CardTitle>
          <CardDescription>
            Admin role changes are restricted to server-side database administration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.map((emp) => (
            <div
              key={emp.id}
              className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900 text-sm">
                    {emp.full_name}
                  </span>
                  <Badge variant={emp.role === "ADMIN" ? "navy" : "royal"}>
                    {emp.role}
                  </Badge>
                  <Badge variant={emp.is_active ? "success" : "danger"}>
                    {emp.is_active ? "Active" : "Deactivated"}
                  </Badge>
                  <Badge variant="outline">{emp.employee_id || "No ID"}</Badge>
                </div>
                <p className="text-xs text-slate-600">
                  {emp.email}
                  {emp.department ? ` · ${emp.department}` : ""}
                  {emp.designation ? ` · ${emp.designation}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(emp);
                    setEmpIdInput(emp.employee_id || "");
                    setDeptInput(emp.department || "");
                    setDesigInput(emp.designation || "");
                  }}
                >
                  Assign ID / Dept
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/reports?userId=${emp.id}`}>
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Report
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant={emp.is_active ? "destructive" : "success"}
                  onClick={() => handleToggleActive(emp)}
                >
                  {emp.is_active ? (
                    <>
                      <UserX className="h-3.5 w-3.5" /> Deactivate
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3.5 w-3.5" /> Activate
                    </>
                  )}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Employee Metadata — {editing?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="space-y-1">
              <Label htmlFor="empIdInput">Employee ID</Label>
              <Input
                id="empIdInput"
                value={empIdInput}
                onChange={(e) => setEmpIdInput(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="deptInput">Department</Label>
              <Input
                id="deptInput"
                value={deptInput}
                onChange={(e) => setDeptInput(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="desigInput">Designation</Label>
              <Input
                id="desigInput"
                value={desigInput}
                onChange={(e) => setDesigInput(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button disabled={saving} onClick={handleSaveMeta}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
