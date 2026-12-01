"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCheck,
  Clock,
  Contact,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Palmtree,
  Receipt,
  Route,
  Settings,
  Shield,
  SlidersHorizontal,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { formatIST } from "@/lib/calculations/ist-time";
import type {
  OrganizationSettings,
  PortalNotification,
  Profile,
} from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PortalShellProps {
  profile: Profile;
  orgSettings: OrganizationSettings;
  initialNotifications: PortalNotification[];
  children: React.ReactNode;
}

const USER_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/attendance", label: "Attendance", icon: Clock },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/leaves", label: "Leave Management", icon: Briefcase },
  { href: "/holidays", label: "Holidays", icon: Palmtree },
  { href: "/site-visits", label: "Site Visits", icon: MapPin },
  { href: "/travel", label: "Travel History", icon: Route },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/reports", label: "Monthly Reports", icon: FileSpreadsheet },
  { href: "/profile", label: "My Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Admin Overview", icon: Shield },
  { href: "/admin/employees", label: "Employee Management", icon: Users },
  { href: "/admin/personal-accounts", label: "Personal Accounts", icon: Contact },
  { href: "/admin/attendance", label: "Attendance Admin", icon: BarChart3 },
  { href: "/admin/leaves", label: "Leave Approvals", icon: CheckCheck },
  { href: "/admin/expenses", label: "Expense Approvals", icon: CreditCard },
  { href: "/admin/settings", label: "Organization Settings", icon: SlidersHorizontal },
];

export function PortalShell({
  profile,
  orgSettings,
  initialNotifications,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);
  const [notifications, setNotifications] =
    useState<PortalNotification[]>(initialNotifications);
  const [istClock, setIstClock] = useState<string>(() =>
    formatIST(new Date(), "dd MMM yyyy, hh:mm a")
  );

  useEffect(() => {
    setNavigatingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!navigatingHref) return;

    // Safety timeout: auto-clear after 6s in case navigation is aborted or network drops
    const timeout = setTimeout(() => {
      setNavigatingHref(null);
    }, 6000);

    const onPopState = () => {
      setNavigatingHref(null);
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("popstate", onPopState);
    };
  }, [navigatingHref]);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest("a") as HTMLAnchorElement | null;
    if (!anchor || !anchor.href) return;

    try {
      const url = new URL(anchor.href, window.location.origin);
      if (url.origin === window.location.origin) {
        const targetPath = url.pathname;
        if (
          targetPath &&
          targetPath !== pathname &&
          !anchor.target &&
          !anchor.hasAttribute("download") &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey
        ) {
          setNavigatingHref(targetPath);
        }
      }
    } catch {
      // Ignore invalid URLs
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setIstClock(formatIST(new Date(), "dd MMM yyyy, hh:mm a"));
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notifOpen]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => { });
  };

  const markOneRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => { });
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="space-y-6">
      <div>
        <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Personal Workspace
        </p>
        <nav className="space-y-1" aria-label="Main Navigation">
          {USER_NAV_ITEMS.map((item) => {
            const isCurrent =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const isPending = navigatingHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (item.href !== pathname) {
                    setNavigatingHref(item.href);
                  }
                  onNavigate?.();
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all relative",
                  isCurrent
                    ? "bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white font-semibold shadow-sm shadow-blue-500/25"
                    : isPending
                      ? "bg-blue-50/90 text-blue-700 font-semibold border border-blue-200/80 shadow-2xs"
                      : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
                )}
              >
                <item.icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isCurrent
                      ? "text-white"
                      : isPending
                        ? "text-blue-600"
                        : "text-slate-400"
                  )}
                />
                <span className="truncate">{item.label}</span>
                {isPending && !isCurrent && (
                  <span className="ml-auto flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {profile.role === "ADMIN" && (
        <div>
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Super Administration
          </p>
          <nav className="space-y-1" aria-label="Admin Navigation">
            {ADMIN_NAV_ITEMS.map((item) => {
              const isCurrent =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              const isPending = navigatingHref === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => {
                    if (item.href !== pathname) {
                      setNavigatingHref(item.href);
                    }
                    onNavigate?.();
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all relative",
                    isCurrent
                      ? "bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white font-semibold shadow-sm shadow-slate-900/20"
                      : isPending
                        ? "bg-slate-100 text-slate-900 font-semibold border border-slate-300/80 shadow-2xs"
                        : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isCurrent
                        ? "text-white"
                        : isPending
                          ? "text-slate-900"
                          : "text-slate-400"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                  {isPending && !isCurrent && (
                    <span className="ml-auto flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-900" />
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </div>
  );

  return (
    <div
      className="min-h-screen flex bg-gradient-to-br from-[#DBEAFE] via-[#EFF6FF] to-[#E0E7FF] relative overflow-x-hidden"
      onClick={handleContainerClick}
    >
      {/* Ambient Colour Theme Glows for Glassmorphism Depth */}
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden no-print">
        <div className="absolute -top-16 -left-16 h-[28rem] w-[28rem] rounded-full bg-blue-500/35 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-[30rem] w-[30rem] rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="absolute -bottom-20 left-1/4 h-[26rem] w-[26rem] rounded-full bg-cyan-400/30 blur-3xl" />
      </div>

      {/* Desktop Sidebar - Frosted Glass */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/60 bg-white/40 backdrop-blur-2xl backdrop-saturate-150 shadow-[4px_0_32px_rgba(37,99,235,0.1)] z-30 no-print">
        <div className="h-16 flex items-center gap-3 px-5 border-b border-slate-200/50 bg-transparent">
          {orgSettings.organization_logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={orgSettings.organization_logo_url}
              alt={orgSettings.organization_name}
              className="h-9 w-9 rounded-xl object-cover border border-slate-200"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0F172A] to-[#2563EB] text-white font-black text-sm shrink-0 shadow-xs">
              <Building2 className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0F172A] truncate tracking-tight">
              {orgSettings.organization_name}
            </p>
            <p className="text-[10px] font-semibold text-[#2563EB] tracking-wide uppercase">
              Smart Portal · IST
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-4">{renderNavLinks()}</div>

        <div className="border-t border-slate-200/50 p-3 bg-white/40 space-y-2">
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/80 border border-slate-200/60 shadow-xs">
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs shrink-0 shadow-xs">
              {profile.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 truncate">
                {profile.full_name}
              </p>
              <p className="text-[10px] text-slate-500 truncate">
                {profile.account_type === "PERSONAL"
                  ? "Personal User"
                  : profile.employee_id || profile.role}
              </p>
            </div>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-[10px] font-bold tracking-tight border",
                profile.role === "ADMIN"
                  ? "bg-slate-900 text-white border-slate-900"
                  : profile.account_type === "PERSONAL"
                    ? "bg-teal-50 text-teal-700 border-teal-200"
                    : "bg-blue-50 text-blue-700 border-blue-200"
              )}
            >
              {profile.role === "ADMIN"
                ? "ADMIN"
                : profile.account_type === "PERSONAL"
                  ? "PERSONAL"
                  : "ORG"}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50/70 rounded-xl transition-colors"
            onClick={handleSignOut}
          >
            <LogOut className="h-3.5 w-3.5 mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer - Native App Slide-Over Sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-white/85 backdrop-blur-2xl h-full flex flex-col shadow-2xl z-10 rounded-r-3xl border-r border-white/60 overflow-hidden">
            {/* Native User Profile Header Card */}
            <div className="p-4 bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#1E1B4B] text-white relative">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute right-3.5 top-3.5 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-3 pt-1">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-extrabold text-sm shadow-md ring-2 ring-white/20">
                  {profile.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <p className="text-sm font-bold text-white truncate">
                    {profile.full_name}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {profile.account_type === "PERSONAL"
                      ? "Personal Workspace"
                      : profile.employee_id || "Organization Member"}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-white/10 text-[11px]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-blue-500/20 text-blue-200 border border-blue-400/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
                  {profile.role === "ADMIN" ? "Super Admin" : profile.account_type === "PERSONAL" ? "Personal Mode" : "Staff"}
                </span>
                <span className="font-mono text-slate-300 text-[10px]">{istClock.split(",")[0]}</span>
              </div>
            </div>

            {/* Navigation items */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>

            {/* Drawer Footer */}
            <div className="border-t border-slate-100 p-3.5 bg-slate-50/80 space-y-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center text-rose-600 border-rose-200/80 hover:bg-rose-50 hover:text-rose-700 rounded-xl font-semibold shadow-xs"
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4 mr-1.5" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 relative">
        {/* Instant Route Transition Top Bar */}
        {navigatingHref && (
          <div
            role="progressbar"
            aria-label="Loading page"
            aria-valuemin={0}
            aria-valuemax={100}
            className="fixed top-0 inset-x-0 z-50 h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 shadow-[0_0_8px_#2563eb] animate-pulse transition-all pointer-events-none"
          />
        )}

        {/* Top Bar - High-End Frosted Glass Mobile & Desktop */}
        <header className="sticky top-0 z-20 h-16 border-b border-white/60 bg-white/40 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_4px_24px_rgba(37,99,235,0.08)] px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100/80 active:bg-slate-200 transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile Brand & Live Status Indicator */}
            <div className="flex items-center gap-2 min-w-0 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0F172A] to-[#2563EB] text-white font-black text-xs shrink-0 shadow-xs">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                  {orgSettings.organization_name}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-emerald-600 font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-mono">IST Live</span>
                </div>
              </div>
            </div>

            {/* Desktop IST Pill */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200/80 px-3.5 py-1.5 rounded-full font-medium shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-semibold text-slate-900">IST:</span>
              <span className="font-mono text-slate-700">{istClock}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 relative">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white shadow-xs">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    aria-hidden="true"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-40 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                      <span className="text-sm font-semibold text-slate-900">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-[#2563EB] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-600">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markOneRead(n.id);
                              setNotifOpen(false);
                              if (n.action_url) {
                                setNavigatingHref(n.action_url);
                                router.push(n.action_url);
                              }
                            }}
                            className={cn(
                              "w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors",
                              !n.is_read && "bg-blue-50/40"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900">
                                {n.title}
                              </p>
                              {!n.is_read && (
                                <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                            <p className="text-[10px] text-slate-500 mt-1">
                              {formatIST(n.created_at, "dd MMM, hh:mm a")}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <Link
              href="/profile"
              prefetch={true}
              onClick={() => {
                if (pathname !== "/profile") {
                  setNavigatingHref("/profile");
                }
              }}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:bg-slate-50 transition-colors"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#172554] text-white text-xs font-bold">
                {profile.full_name.slice(0, 2).toUpperCase()}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[120px] truncate">
                {profile.full_name}
              </span>
            </Link>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation with Safe Area Insets - iOS Native App Glassy Tab Bar */}
        <nav
          aria-label="Mobile Quick Navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/60 bg-white/45 backdrop-blur-2xl backdrop-saturate-150 grid grid-cols-5 h-[calc(4.25rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] no-print shadow-[0_-8px_32px_rgba(37,99,235,0.12)]"
        >
          {[
            { href: "/dashboard", label: "Home", icon: LayoutDashboard },
            { href: "/attendance", label: "Attend", icon: Clock },
            { href: "/calendar", label: "Calendar", icon: CalendarDays },
            { href: "/site-visits", label: "Visits", icon: MapPin },
            { href: "/travel", label: "Travel", icon: Route },
          ].map((item) => {
            const isCurrent =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const isPending = navigatingHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (item.href !== pathname) {
                    setNavigatingHref(item.href);
                  }
                }}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-all relative select-none",
                  isCurrent
                    ? "text-[#2563EB] font-bold"
                    : isPending
                      ? "text-blue-500 font-semibold"
                      : "text-slate-600 hover:text-slate-900 active:scale-95"
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-center h-8 w-11 rounded-full transition-all duration-200",
                    isCurrent
                      ? "bg-blue-600 text-white shadow-xs scale-105"
                      : isPending
                        ? "bg-blue-50 text-blue-600 animate-pulse"
                        : "text-slate-500"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                </div>
                <span className="tracking-tight">{item.label}</span>
                {isPending && !isCurrent && (
                  <span className="absolute top-1.5 right-3 flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-600" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
