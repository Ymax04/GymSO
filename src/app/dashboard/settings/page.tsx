import { createClient } from "@/lib/supabase/server";
import { requireGymOwnerContext } from "@/lib/auth";
import { SettingsManager } from "@/components/dashboard/settings-manager";
import type { MemberInvitation, Profile } from "@/types/database";

export default async function SettingsPage() {
  const ctx = await requireGymOwnerContext();
  const gym = ctx.gym!;
  const supabase = await createClient();

  const [staffRes, invitesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("gym_id", gym.id)
      .in("role", ["gym_owner", "trainer"])
      .order("created_at", { ascending: true }),
    supabase
      .from("member_invitations")
      .select("*")
      .eq("gym_id", gym.id)
      .eq("role", "trainer")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <SettingsManager
      gym={gym}
      staff={(staffRes.data ?? []) as Profile[]}
      trainerInvites={(invitesRes.data ?? []) as MemberInvitation[]}
    />
  );
}
