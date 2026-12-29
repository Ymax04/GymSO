import { createClient } from "@/lib/supabase/server";
import { requireGymOwnerContext } from "@/lib/auth";
import { ReportsManager } from "@/components/dashboard/reports-manager";
import type { GymStatement } from "@/types/database";

export default async function ReportsPage() {
  const ctx = await requireGymOwnerContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gym_statements")
    .select("id, gym_id, period_start, period_end, report_type, generated_at")
    .eq("gym_id", ctx.gym!.id)
    .order("generated_at", { ascending: false });

  if (error) {
    throw new Error(`Could not load gym statements: ${error.message}`);
  }

  return <ReportsManager statements={(data ?? []) as GymStatement[]} />;
}
