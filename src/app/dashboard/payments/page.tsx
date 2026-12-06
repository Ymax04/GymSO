import { createClient } from "@/lib/supabase/server";
import { requireGymOwnerContext } from "@/lib/auth";
import { PaymentsManager } from "@/components/dashboard/payments-manager";
import type { Member, MembershipPlan, PaymentRecord } from "@/types/database";

export default async function PaymentsPage() {
  const ctx = await requireGymOwnerContext();
  const gym = ctx.gym!;
  const supabase = await createClient();

  const [membersRes, plansRes, paymentsRes] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, email, membership_plan_id")
      .eq("gym_id", gym.id)
      .order("full_name", { ascending: true }),
    supabase
      .from("membership_plans")
      .select("*")
      .eq("gym_id", gym.id)
      .order("price", { ascending: true }),
    supabase
      .from("payments")
      .select(
        "*, member:members(id, full_name, email), membership_plan:membership_plans(id, name)"
      )
      .eq("gym_id", gym.id)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  return (
    <PaymentsManager
      brandSecondaryColor={gym.secondary_color}
      members={(membersRes.data ?? []) as Member[]}
      plans={(plansRes.data ?? []) as MembershipPlan[]}
      payments={(paymentsRes.data ?? []) as PaymentRecord[]}
    />
  );
}
