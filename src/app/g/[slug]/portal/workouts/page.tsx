import { createClient } from "@/lib/supabase/server";
import { requireMemberPortalContext } from "@/lib/auth";
import { MemberWorkoutsView } from "@/components/portal/member-workouts-view";
import type {
  WorkoutAssignment,
  WorkoutCompletion,
  WorkoutLog,
} from "@/types/database";

export default async function MemberWorkoutsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { gym, member } = await requireMemberPortalContext(slug);
  const supabase = await createClient();

  const [assignmentsRes, logsRes, completionsRes] = await Promise.all([
    supabase
      .from("workout_assignments")
      .select("*, workout_plan:workout_plans(*)")
      .eq("gym_id", gym.id)
      .eq("member_id", member.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_logs")
      .select("*, workout_plan:workout_plans(id, title)")
      .eq("gym_id", gym.id)
      .eq("member_id", member.id)
      .order("completed_at", { ascending: false })
      .limit(100),
    supabase
      .from("workout_completions")
      .select("*")
      .eq("gym_id", gym.id)
      .eq("member_id", member.id)
      .order("completed_date", { ascending: false })
      .limit(365),
  ]);

  return (
    <MemberWorkoutsView
      gymSlug={gym.slug}
      brandSecondaryColor={gym.secondary_color}
      brandAccentColor={gym.accent_color}
      assignments={(assignmentsRes.data ?? []) as WorkoutAssignment[]}
      completions={(completionsRes.data ?? []) as WorkoutCompletion[]}
      logs={(logsRes.data ?? []) as WorkoutLog[]}
    />
  );
}
