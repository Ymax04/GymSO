import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import { MembersManager } from "@/components/dashboard/members-manager";
import type { Member, MemberInvitation, MembershipPlan, Profile } from "@/types/database";

export default async function MembersPage() {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const gym = ctx.gym!;
  const supabase = await createClient();

  const [membersRes, plansRes, invitesRes, trainersRes] = await Promise.all([
    supabase
      .from("members")
      .select("*, membership_plan:membership_plans(id, name, price, currency, duration_days), assigned_trainer:profiles!members_assigned_trainer_id_fkey(id, full_name)")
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
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("gym_id", gym.id)
      .in("role", ["gym_owner", "trainer"])
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  return (
    <MembersManager
      gymSlug={gym.slug}
      brandSecondaryColor={gym.secondary_color}
      initialMembers={(membersRes.data ?? []) as Member[]}
      plans={(plansRes.data ?? []) as MembershipPlan[]}
      invitations={(invitesRes.data ?? []) as MemberInvitation[]}
      trainers={(trainersRes.data ?? []) as Pick<Profile, "id" | "full_name">[]}
    />
  );
}
