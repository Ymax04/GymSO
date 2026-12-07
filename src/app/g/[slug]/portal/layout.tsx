import { requireMemberPortalContext } from "@/lib/auth";
import { AppShell, type NavItem } from "@/components/layout/app-shell";
import { AttendanceRealtimeRefresh } from "@/components/attendance-realtime-refresh";

export const dynamic = "force-dynamic";

export default async function MemberPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { ctx, gym, member } = await requireMemberPortalContext(slug);

  const base = `/g/${gym.slug}/portal`;
  const navItems: NavItem[] = [
    { label: "Overview", href: base, icon: "portal", exact: true },
    { label: "Workout Timetable", href: `${base}/workouts`, icon: "workouts" },
    { label: "Attendance History", href: `${base}/attendance`, icon: "attendance" },
    { label: "Profile & Plan", href: `${base}/profile`, icon: "profile" },
  ];

  return (
    <AppShell
      brandName={gym.name}
      brandSubtitle="Member Portal"
      branding={gym}
      navItems={navItems}
      userFullName={member.full_name}
      userEmail={ctx.email}
      userRole="member"
      signOutRedirect={`/g/${gym.slug}`}
    >
      <AttendanceRealtimeRefresh gymId={gym.id} />
      {children}
    </AppShell>
  );
}
