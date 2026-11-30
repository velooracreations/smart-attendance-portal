"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Contact,
  FileSpreadsheet,
  Mail,
  Phone,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  adminCreateEmployeeAction,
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
  DialogDescription,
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
  const [typeFilter, setTypeFilter] = useState<
    "ALL" | "ORGANIZATION" | "PERSONAL"
  >("ALL");

  // Edit metadata modal
  const [editing, setEditing] = useState<Profile | null>(null);
  const [empIdInput, setEmpIdInput] = useState("");
  const [deptInput, setDeptInput] = useState("");
  const [desigInput, setDesigInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Register new organization employee modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newEmpId, setNewEmpId] = useState("");
  const [newDept, setNewDept] = useState("");
  const [newDesig, setNewDesig] = useState("");
  const [newRole, setNewRole] = useState<"USER" | "ADMIN">("USER");
  const [creating, setCreating] = useState(false);

  const orgCount = useMemo(
    () => employees.filter((e) => e.account_type === "ORGANIZATION").length,
    [employees]
  );
  const personalCount = useMemo(
    () => employees.filter((e) => e.account_type === "PERSONAL").length,
    [employees]
  );

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (typeFilter !== "ALL" && e.account_type !== typeFilter) return false;
      if (statusFilter === "ACTIVE" && !e.is_active) return false;
      if (statusFilter === "INACTIVE" && e.is_active) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.full_name.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          (e.phone ?? "").toLowerCase().includes(q) ||
          (e.employee_id ?? "").toLowerCase().includes(q) ||
          (e.department ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, search, statusFilter, typeFilter]);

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

  const handleCreateEmployee = async () => {
    setCreating(true);
    const res = await adminCreateEmployeeAction({
      fullName: newName,
      email: newEmail,
      password: newPassword,
      employeeId: newEmpId,
      department: newDept,
      designation: newDesig,
      role: newRole,
    });
    setCreating(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(`Organization account created for ${newEmail}`);
    setCreateOpen(false);
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    setNewEmpId("");
    setNewDept("");
    setNewDesig("");
    setNewRole("USER");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554] tracking-tight">User &amp; Employee Directory</h1>
          <p className="text-sm text-slate-600">
            Manage organization employees, inspect personal accounts, and assign metadata.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/personal-accounts">
              <Contact className="h-4 w-4" /> Personal Accounts Directory ({personalCount})
            </Link>
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" /> Register Organization Employee
          </Button>
        </div>
      </div>

      {/* Account Type Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTypeFilter("ALL")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
            typeFilter === "ALL"
              ? "bg-[#172554] text-white border-[#172554] shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          All Users ({employees.length})
        </button>
        <button
          type="button"
          onClick={() => setTypeFilter("ORGANIZATION")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
            typeFilter === "ORGANIZATION"
              ? "bg-[#2563EB] text-white border-[#2563EB] shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Organization Employees ({orgCount})
        </button>
        <button
          type="button"
          onClick={() => setTypeFilter("PERSONAL")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
            typeFilter === "PERSONAL"
              ? "bg-teal-700 text-white border-teal-700 shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Personal Accounts ({personalCount})
        </button>
      </div>

      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
            <Input
              aria-label="Search employees"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, phone, Employee ID, department..."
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
            Organization employees are created by administrators; self-registered
            accounts run in Personal Mode.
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
                  <Badge variant={emp.account_type === "PERSONAL" ? "teal" : "outline"}>
                    {emp.account_type === "PERSONAL" ? "Personal" : "Organization"}
                  </Badge>
                  <Badge variant={emp.is_active ? "success" : "danger"}>
                    {emp.is_active ? "Active" : "Deactivated"}
                  </Badge>
                  <Badge variant="outline">{emp.employee_id || "No ID"}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 pt-0.5">
                  <span className="flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-blue-600" />
                    <a href={`mailto:${emp.email}`} className="hover:underline text-blue-600">
                      {emp.email}
                    </a>
                  </span>
                  {emp.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      <a href={`tel:${emp.phone}`} className="hover:underline text-emerald-700 font-medium">
                        {emp.phone}
                      </a>
                    </span>
                  )}
                  {emp.department && <span>· Dept: {emp.department}</span>}
                  {emp.designation && <span>· {emp.designation}</span>}
                </div>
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

      {/* Register Organization Employee Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Register Organization Employee</DialogTitle>
            <DialogDescription>
              Create an Organization-mode account with confirmed email credentials.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="newEmpName">Full Name</Label>
                <Input
                  id="newEmpName"
                  placeholder="Priya Patel"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="newEmpEmail">Work Email</Label>
                <Input
                  id="newEmpEmail"
                  type="email"
                  placeholder="priya@velooracreations.in"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="newEmpPassword">Temporary Password</Label>
                <Input
                  id="newEmpPassword"
                  type="password"
                  placeholder="Min 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="newEmpRole">Role</Label>
                <Select
                  value={newRole}
                  onValueChange={(v) => setNewRole(v as "USER" | "ADMIN")}
                >
                  <SelectTrigger id="newEmpRole" aria-label="Role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USER">Employee (USER)</SelectItem>
                    <SelectItem value="ADMIN">Administrator (ADMIN)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="newEmpId">Employee ID</Label>
                <Input
                  id="newEmpId"
                  placeholder="EMP-002"
                  value={newEmpId}
                  onChange={(e) => setNewEmpId(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="newEmpDept">Department</Label>
                <Input
                  id="newEmpDept"
                  placeholder="Operations"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="newEmpDesig">Designation</Label>
                <Input
                  id="newEmpDesig"
                  placeholder="Field Executive"
                  value={newDesig}
                  onChange={(e) => setNewDesig(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button disabled={creating} onClick={handleCreateEmployee}>
                {creating ? "Creating..." : "Create Employee Account"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign ID / Dept Modal */}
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
