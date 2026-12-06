import { createClient } from "@/lib/supabase/server";
import { requireGymOwnerContext } from "@/lib/auth";
import { PlansManager } from "@/components/dashboard/plans-manager";
import type { MembershipPlan } from "@/types/database";

export default async function PlansPage() {
  const ctx = await requireGymOwnerContext();
  const gym = ctx.gym!;
  const supabase = await createClient();

  const { data: plans } = await supabase
    .from("membership_plans")
    .select("*")
    .eq("gym_id", gym.id)
    .order("price", { ascending: true });

  return (
    <PlansManager
      brandSecondaryColor={gym.secondary_color}
      plans={(plans ?? []) as MembershipPlan[]}
    />
  );
}
