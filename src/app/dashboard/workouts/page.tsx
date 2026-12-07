import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import { WorkoutsManager } from "@/components/dashboard/workouts-manager";
import { DietPlansManager } from "@/components/dashboard/diet-plans-manager";
import type {
  DietAssignment,
  DietPlan,
  Member,
  WorkoutAssignment,
  WorkoutLog,
  WorkoutPlan,
} from "@/types/database";

export default async function WorkoutsPage() {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const gym = ctx.gym!;
  const supabase = await createClient();

  const [plansRes, assignmentsRes, logsRes, membersRes, dietPlansRes, dietAssignmentsRes] = await Promise.all([
    supabase
      .from("workout_plans")
      .select("*")
      .eq("gym_id", gym.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_assignments")
      .select(
        "*, member:members(id, full_name, email), workout_plan:workout_plans(*)"
      )
      .eq("gym_id", gym.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_logs")
      .select(
        "*, member:members(id, full_name), workout_plan:workout_plans(id, title)"
      )
      .eq("gym_id", gym.id)
      .order("completed_at", { ascending: false })
      .limit(100),
    supabase
      .from("members")
      .select("id, full_name, email")
      .eq("gym_id", gym.id)
      .eq("status", "active")
      .order("full_name", { ascending: true }),
    supabase
      .from("diet_plans")
      .select("*")
      .eq("gym_id", gym.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("diet_assignments")
      .select("*, member:members(id, full_name), diet_plan:diet_plans(*)")
      .eq("gym_id", gym.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-8">
      <WorkoutsManager
        brandSecondaryColor={gym.secondary_color}
        plans={(plansRes.data ?? []) as WorkoutPlan[]}
        assignments={(assignmentsRes.data ?? []) as WorkoutAssignment[]}
        logs={(logsRes.data ?? []) as WorkoutLog[]}
        members={(membersRes.data ?? []) as Member[]}
      />
      <DietPlansManager
        brandSecondaryColor={gym.secondary_color}
        plans={(dietPlansRes.data ?? []) as DietPlan[]}
        assignments={(dietAssignmentsRes.data ?? []) as DietAssignment[]}
        members={(membersRes.data ?? []) as Array<{ id: string; full_name: string }>}
      />
    </div>
  );
}
