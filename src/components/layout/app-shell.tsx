"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Building2,
  CalendarCheck,
  CreditCard,
  Dumbbell,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { buildBrandStyle, cn } from "@/lib/utils";
import { signOutAction } from "@/lib/actions/auth-actions";
import type { PublicGymBranding, UserRole } from "@/types/database";

export type NavIconKey =
  | "dashboard"
  | "members"
  | "plans"
  | "attendance"
  | "payments"
  | "workouts"
  | "reports"
  | "settings"
  | "admin"
  | "profile"
  | "portal";

const ICON_MAP: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  members: Users,
  plans: Ticket,
  attendance: CalendarCheck,
  payments: CreditCard,
  workouts: Dumbbell,
  reports: FileText,
  settings: Settings,
  admin: ShieldCheck,
  profile: UserCheck,
  portal: Activity,
};

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconKey;
  exact?: boolean;
}

interface AppShellProps {
  brandName: string;
  brandSubtitle?: string;
  branding?: Partial<PublicGymBranding> | null;
  navItems: NavItem[];
  userFullName: string;
  userEmail: string;
  userRole: UserRole;
  signOutRedirect?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  gym_owner: "Gym Owner",
  trainer: "Trainer",
  member: "Member",
};

export function AppShell({
  brandName,
  brandSubtitle,
  branding,
  navItems,
  userFullName,
  userEmail,
  userRole,
  signOutRedirect = "/login",
  headerAction,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const brandVars = buildBrandStyle(branding);
  const primaryColor = branding?.primary_color || "#0F172A";
  const secondaryColor = branding?.secondary_color || "#2563EB";

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const isNavActive = (item: NavItem) => {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderNav = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-5 py-4">
        <BrandLogo
          name={brandName}
          logoUrl={branding?.logo_url}
          primaryColor={primaryColor}
          subtitle={brandSubtitle}
        />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4">
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.icon] ?? Building2;
          const active = isNavActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
              style={
                active
                  ? {
                      backgroundColor: secondaryColor,
                      color: "var(--brand-secondary-text)",
                    }
                  : undefined
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">
              {userFullName}
            </p>
            <span
              className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold text-white"
              style={{ backgroundColor: primaryColor }}
            >
              {ROLE_LABELS[userRole]}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">{userEmail}</p>
        </div>

        <form action={signOutAction.bind(null, signOutRedirect)}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div
      style={brandVars as React.CSSProperties}
      className="min-h-screen bg-slate-50 text-slate-900"
    >
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-dvh w-72 max-w-[85vw] bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {renderNav(() => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo
                name={brandName}
                logoUrl={branding?.logo_url}
                primaryColor={primaryColor}
                size="sm"
              />
            </div>
            <div
              className="hidden h-2 w-2 rounded-full lg:block"
              style={{ backgroundColor: branding?.accent_color || "#10B981" }}
            />
            <span className="hidden text-xs font-medium text-slate-500 lg:inline">
              Powered by GymSO
            </span>
          </div>
          {headerAction ? <div>{headerAction}</div> : null}
        </header>

        <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
