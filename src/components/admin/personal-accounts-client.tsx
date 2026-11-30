"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock,
  Copy,
  Download,
  FileSpreadsheet,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { adminToggleUserActiveAction } from "@/lib/actions/admin-actions";
import { formatIST } from "@/lib/calculations/ist-time";
import { describeCycle } from "@/lib/calculations/attendance-cycle";
import type { Profile } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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

interface PersonalAccountsClientProps {
  personalUsers: Profile[];
  currentAdminEmail: string;
}

export function PersonalAccountsClient({
  personalUsers,
  currentAdminEmail,
}: PersonalAccountsClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    "ALL"
  );

  const filtered = useMemo(() => {
    return personalUsers.filter((u) => {
      if (statusFilter === "ACTIVE" && !u.is_active) return false;
      if (statusFilter === "INACTIVE" && u.is_active) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.full_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone ?? "").toLowerCase().includes(q) ||
          (u.designation ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [personalUsers, search, statusFilter]);

  const handleToggleActive = async (user: Profile) => {
    const res = await adminToggleUserActiveAction(user.id, !user.is_active);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `${user.full_name} ${!user.is_active ? "activated" : "deactivated"}.`
    );
    router.refresh();
  };

  const copyToClipboard = (text: string, label: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard`);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      toast.success(`${label} copied to clipboard`);
    }
  };

  const exportCSV = () => {
    const headers = [
      "Full Name",
      "Email",
      "Phone",
      "Account Type",
      "Status",
      "Registered At (IST)",
      "Target Hours",
      "Cycle Type",
    ];
    const rows = filtered.map((u) => {
      const pp = u.personal_policy ?? {};
      return [
        `"${u.full_name}"`,
        `"${u.email}"`,
        `"${u.phone || "N/A"}"`,
        `"PERSONAL"`,
        `"${u.is_active ? "Active" : "Deactivated"}"`,
        `"${formatIST(u.created_at, "dd MMM yyyy, hh:mm a")}"`,
        `"${pp.required_daily_hours || 8}h"`,
        `"${describeCycle(pp.cycle_type || "CALENDAR", pp.cycle_start_day || 1)}"`,
      ];
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `personal_accounts_directory_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Exported personal accounts CSV");
  };

  const totalCount = personalUsers.length;
  const activeCount = personalUsers.filter((u) => u.is_active).length;
  const withPhoneCount = personalUsers.filter((u) => Boolean(u.phone)).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#172554] tracking-tight">
              Personal Accounts Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-[#2563EB]">
              Super Admin View
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Complete contact registry and status of all self-registered personal accounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button size="sm" asChild>
            <Link href="/admin/employees">
              <Users className="h-4 w-4" /> Org Employees View
            </Link>
          </Button>
        </div>
      </div>

      {/* Metric Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-blue-50/30">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Total Personal Users
              </p>
              <p className="text-2xl font-bold text-[#172554] mt-1">{totalCount}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-100/80 text-[#2563EB] flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-emerald-50/30">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Active Accounts
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-violet-50/30">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Verified Contact Details
              </p>
              <p className="text-2xl font-bold text-violet-700 mt-1">
                {withPhoneCount} / {totalCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-violet-100/80 text-violet-700 flex items-center justify-center">
              <Phone className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <Input
              aria-label="Search personal accounts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, phone number..."
              className="pl-9.5 rounded-xl border-slate-200"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) =>
              setStatusFilter(v as "ALL" | "ACTIVE" | "INACTIVE")
            }
          >
            <SelectTrigger aria-label="Filter status" className="rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Account Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active Accounts</SelectItem>
              <SelectItem value="INACTIVE">Deactivated Accounts</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Personal Accounts List */}
      <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base text-[#172554]">
                Registered Personal Users ({filtered.length})
              </CardTitle>
              <CardDescription>
                Direct contact details and personal schedule configuration
              </CardDescription>
            </div>
            <span className="text-xs text-slate-500">
              Super Admin: <span className="font-mono text-slate-700">{currentAdminEmail}</span>
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500 space-y-2">
              <Users className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No personal accounts match your criteria</p>
              <p className="text-xs text-slate-400">
                Try adjusting your search terms or clearing status filters.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((user) => {
                const pp = user.personal_policy ?? {};
                return (
                  <div
                    key={user.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    {/* User Info & Contact Details */}
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-sm shrink-0 shadow-xs">
                        {user.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 text-base">
                            {user.full_name}
                          </span>
                          <Badge variant={user.is_active ? "success" : "danger"}>
                            {user.is_active ? "Active" : "Deactivated"}
                          </Badge>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                            Personal Mode
                          </span>
                        </div>

                        {/* Direct Contact Links */}
                        <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-600 pt-0.5">
                          {/* Email */}
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                            <a
                              href={`mailto:${user.email}`}
                              className="font-medium text-blue-600 hover:underline"
                            >
                              {user.email}
                            </a>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(user.email, "Email")}
                              className="text-slate-400 hover:text-slate-600 p-0.5"
                              title="Copy email"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                          </div>

                          {/* Phone */}
                          <div className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            {user.phone ? (
                              <>
                                <a
                                  href={`tel:${user.phone}`}
                                  className="font-medium text-emerald-700 hover:underline"
                                >
                                  {user.phone}
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard(user.phone!, "Phone")
                                  }
                                  className="text-slate-400 hover:text-slate-600 p-0.5"
                                  title="Copy phone"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                              </>
                            ) : (
                              <span className="text-slate-400 italic">
                                Phone not provided
                              </span>
                            )}
                          </div>

                          {/* Registration Date */}
                          <div className="flex items-center gap-1 text-slate-500">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            <span>
                              Registered:{" "}
                              {formatIST(user.created_at, "dd MMM yyyy, hh:mm a")}
                            </span>
                          </div>
                        </div>

                        {/* Personal Work Schedule / Cycle Details */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-1">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3 text-slate-400" />
                            Cycle:{" "}
                            <strong className="text-slate-700">
                              {describeCycle(
                                pp.cycle_type || "CALENDAR",
                                pp.cycle_start_day || 1
                              )}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Target:{" "}
                            <strong className="text-slate-700">
                              {pp.required_daily_hours || 8}h / day
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Hours:{" "}
                            <strong className="text-slate-700 font-mono">
                              {(pp.office_start_time || "09:30").slice(0, 5)} –{" "}
                              {(pp.office_close_time || "18:30").slice(0, 5)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 self-start lg:self-center pl-14 lg:pl-0">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/reports?userId=${user.id}`}>
                          <FileSpreadsheet className="h-3.5 w-3.5" /> View Report
                        </Link>
                      </Button>

                      <Button
                        size="sm"
                        variant={user.is_active ? "destructive" : "success"}
                        onClick={() => handleToggleActive(user)}
                      >
                        {user.is_active ? (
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
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
