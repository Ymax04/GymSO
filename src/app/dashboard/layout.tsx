import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireStaffContext } from "@/lib/auth";
import { AppShell, type NavItem } from "@/components/layout/app-shell";
import { AttendanceRealtimeRefresh } from "@/components/attendance-realtime-refresh";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const gym = ctx.gym!;
  const isOwner = ctx.profile.role === "gym_owner";

  const navItems: NavItem[] = [
    { label: "Overview", href: "/dashboard", icon: "dashboard", exact: true },
    { label: "Members", href: "/dashboard/members", icon: "members" },
    ...(isOwner
      ? [{ label: "Membership Plans", href: "/dashboard/plans", icon: "plans" as const }]
      : []),
    { label: "Attendance", href: "/dashboard/attendance", icon: "attendance" },
    ...(isOwner
      ? [{ label: "Payments", href: "/dashboard/payments", icon: "payments" as const }]
      : []),
    { label: "Workouts", href: "/dashboard/workouts", icon: "workouts" },
    ...(isOwner
      ? [{ label: "Gym Branding & Staff", href: "/dashboard/settings", icon: "settings" as const }]
      : []),
  ];

  return (
    <AppShell
      brandName={gym.name}
      brandSubtitle={`/g/${gym.slug}`}
      branding={gym}
      navItems={navItems}
      userFullName={ctx.profile.full_name}
      userEmail={ctx.email}
      userRole={ctx.profile.role}
      signOutRedirect="/login"
      headerAction={
        <Link
          href={`/g/${gym.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Member Portal
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <AttendanceRealtimeRefresh gymId={gym.id} />
      {children}
    </AppShell>
  );
}
