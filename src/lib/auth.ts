import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import type { Gym, Member, Profile, UserRole } from "@/types/database";

export interface AuthContext {
  userId: string;
  email: string;
  profile: Profile;
  gym: Gym | null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  if (!hasSupabaseEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (profileError || !profile) {
    return null;
  }

  let gym: Gym | null = null;
  if (profile.gym_id) {
    const { data: gymData } = await supabase
      .from("gyms")
      .select("*")
      .eq("id", profile.gym_id)
      .maybeSingle<Gym>();
    gym = gymData ?? null;
  }

  return {
    userId: user.id,
    email: profile.email || user.email || "",
    profile,
    gym,
  };
}

export async function requireStaffContext(
  allowedRoles: UserRole[] = ["gym_owner", "trainer"]
): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }

  if (ctx.profile.role === "super_admin") {
    redirect("/admin");
  }

  if (!ctx.profile.is_active) {
    redirect("/login?error=account_disabled");
  }

  if (!ctx.profile.gym_id || !ctx.gym) {
    if (ctx.profile.role === "gym_owner") {
      redirect("/onboarding");
    }
    redirect("/login?error=no_gym");
  }

  if (!ctx.gym.is_active || ctx.gym.subscription_status === "suspended") {
    redirect("/suspended");
  }

  if (ctx.profile.role === "member") {
    redirect(`/g/${ctx.gym.slug}/portal`);
  }

  if (!allowedRoles.includes(ctx.profile.role)) {
    redirect("/dashboard");
  }

  return ctx;
}

export async function requireGymOwnerContext(): Promise<AuthContext> {
  return requireStaffContext(["gym_owner"]);
}

export async function requireSuperAdminContext(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.profile.role !== "super_admin" || !ctx.profile.is_active) {
    redirect("/dashboard");
  }
  return ctx;
}

export async function requireMemberPortalContext(slug: string): Promise<{
  ctx: AuthContext;
  gym: Gym;
  member: Member;
}> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect(`/g/${slug}`);
  }

  if (!ctx.profile.is_active) {
    redirect(`/g/${slug}?error=account_disabled`);
  }

  if (ctx.profile.role === "super_admin") {
    redirect("/admin");
  }

  if (!ctx.gym || ctx.gym.slug !== slug.toLowerCase()) {
    redirect(`/g/${slug}?error=wrong_gym`);
  }

  if (!ctx.gym.is_active || ctx.gym.subscription_status === "suspended") {
    redirect("/suspended");
  }

  if (ctx.profile.role !== "member") {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const { data: member } = await supabase
    .from("members")
    .select("*, membership_plan:membership_plans(id, name, price, currency, duration_days), assigned_trainer:profiles!members_assigned_trainer_id_fkey(id, full_name)")
    .eq("gym_id", ctx.gym.id)
    .eq("user_id", ctx.userId)
    .maybeSingle<Member>();

  if (!member) {
    redirect(`/g/${slug}?error=member_not_linked`);
  }

  return { ctx, gym: ctx.gym, member };
}
