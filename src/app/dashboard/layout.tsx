import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireStaffContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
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
  let weeklyStatementReady = false;
  if (isOwner) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gym_statements")
      .select("id")
      .eq("gym_id", gym.id)
      .eq("report_type", "weekly")
      .order("generated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      throw new Error(`Could not check for new gym statements: ${error.message}`);
    }
    weeklyStatementReady = Boolean(data);
  }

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
      ? [
          { label: "Statements & Exports", href: "/dashboard/reports", icon: "reports" as const },
          { label: "Gym Branding & Staff", href: "/dashboard/settings", icon: "settings" as const },
        ]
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
      {weeklyStatementReady ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span>
            Your weekly statement is ready. Download and save the PDF for your records.
          </span>
          <Link
            href="/dashboard/reports"
            className="font-semibold underline underline-offset-2"
          >
            View statements
          </Link>
        </div>
      ) : null}
      {children}
    </AppShell>
  );
}
