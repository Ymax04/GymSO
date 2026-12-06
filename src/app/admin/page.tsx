import { createClient } from "@/lib/supabase/server";
import { requireSuperAdminContext } from "@/lib/auth";
import { AppShell, type NavItem } from "@/components/layout/app-shell";
import { AdminGymsManager } from "@/components/admin/admin-gyms-manager";
import type { AdminGymSummary } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const ctx = await requireSuperAdminContext();
  const supabase = await createClient();

  const { data } = await supabase.rpc("admin_get_gyms_summary");
  const gyms = (data ?? []) as AdminGymSummary[];

  const navItems: NavItem[] = [
    { label: "Registered Gyms", href: "/admin", icon: "admin", exact: true },
  ];

  return (
    <AppShell
      brandName="GymSO Admin"
      brandSubtitle="Platform Console"
      navItems={navItems}
      userFullName={ctx.profile.full_name}
      userEmail={ctx.email}
      userRole="super_admin"
      signOutRedirect="/login"
    >
      <AdminGymsManager gyms={gyms} />
    </AppShell>
  );
}
