"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireGymOwnerContext, requireStaffContext } from "@/lib/auth";
import {
  gymSettingsSchema,
  invitationSchema,
  membershipPlanSchema,
} from "@/lib/validations";
import type { ActionResult } from "./auth-actions";

export async function updateGymSettingsAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const parsed = gymSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings" };
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.time_zone }).format();
  } catch {
    return { ok: false, error: "Select a valid IANA timezone." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("gyms")
    .update({
      name: parsed.data.name,
      slug: parsed.data.slug,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      address: parsed.data.address || null,
      time_zone: parsed.data.time_zone,
      primary_color: parsed.data.primary_color,
      secondary_color: parsed.data.secondary_color,
      accent_color: parsed.data.accent_color,
    })
    .eq("id", ctx.gym!.id);

  if (error) {
    if (error.message.includes("gyms_slug_key") || error.message.includes("duplicate")) {
      return { ok: false, error: "That gym portal URL slug is already in use." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath(`/g/${parsed.data.slug}`, "layout");
  return { ok: true };
}

export async function updateGymLogoUrlAction(
  logoUrl: string | null
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("gyms")
    .update({ logo_url: logoUrl })
    .eq("id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath(`/g/${ctx.gym!.slug}`, "layout");
  return { ok: true };
}

export async function createMembershipPlanAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const parsed = membershipPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid plan data" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("membership_plans").insert({
    gym_id: ctx.gym!.id,
    name: parsed.data.name,
    description: parsed.data.description || null,
    price: parsed.data.price,
    currency: parsed.data.currency,
    duration_days: parsed.data.duration_days,
    is_active: parsed.data.is_active,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/plans");
  revalidatePath("/dashboard/members");
  return { ok: true };
}

export async function updateMembershipPlanAction(
  planId: string,
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const parsed = membershipPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid plan data" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("membership_plans")
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
      price: parsed.data.price,
      currency: parsed.data.currency,
      duration_days: parsed.data.duration_days,
      is_active: parsed.data.is_active,
    })
    .eq("id", planId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/plans");
  revalidatePath("/dashboard/members");
  return { ok: true };
}

export async function toggleMembershipPlanStatusAction(
  planId: string,
  isActive: boolean
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("membership_plans")
    .update({ is_active: isActive })
    .eq("id", planId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/plans");
  return { ok: true };
}

export async function createStaffInvitationAction(
  input: unknown
): Promise<ActionResult<{ token: string }>> {
  const ctx = await requireGymOwnerContext();
  const parsed = invitationSchema.safeParse({
    ...(typeof input === "object" && input !== null ? input : {}),
    role: "trainer",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid trainer invite" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("member_invitations")
    .insert({
      gym_id: ctx.gym!.id,
      email: parsed.data.email,
      full_name: parsed.data.full_name || null,
      role: "trainer",
      created_by: ctx.userId,
    })
    .select("token")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/settings");
  return { ok: true, data: { token: data.token } };
}

export async function revokeInvitationAction(
  invitationId: string
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const supabase = await createClient();

  let query = supabase
    .from("member_invitations")
    .update({ status: "revoked" })
    .eq("id", invitationId)
    .eq("gym_id", ctx.gym!.id);

  if (ctx.profile.role === "trainer") {
    query = query.eq("role", "member");
  }

  const { error } = await query;
  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/members");
  revalidatePath("/dashboard/settings");
  return { ok: true };
}
