import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import { MembersManager } from "@/components/dashboard/members-manager";
import type { Member, MemberInvitation, MembershipPlan } from "@/types/database";

export default async function MembersPage() {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const gym = ctx.gym!;
  const supabase = await createClient();

  const [membersRes, plansRes, invitesRes] = await Promise.all([
    supabase
      .from("members")
      .select("*, membership_plan:membership_plans(id, name, price, currency, duration_days)")
      .eq("gym_id", gym.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("membership_plans")
      .select("*")
      .eq("gym_id", gym.id)
      .order("price", { ascending: true }),
    supabase
      .from("member_invitations")
      .select("*")
      .eq("gym_id", gym.id)
      .eq("role", "member")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <MembersManager
      gymSlug={gym.slug}
      brandSecondaryColor={gym.secondary_color}
      initialMembers={(membersRes.data ?? []) as Member[]}
      plans={(plansRes.data ?? []) as MembershipPlan[]}
      invitations={(invitesRes.data ?? []) as MemberInvitation[]}
    />
  );
}
