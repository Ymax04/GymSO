"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import { memberSchema } from "@/lib/validations";
import { computeExpiryDate } from "@/lib/utils";
import type { ActionResult } from "./auth-actions";

async function resolveExpiryDate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  gymId: string,
  planId: string | undefined,
  joiningDate: string,
  explicitExpiry: string | undefined
): Promise<string | null> {
  if (explicitExpiry) {
    return explicitExpiry;
  }
  if (!planId) {
    return null;
  }
  const { data: plan } = await supabase
    .from("membership_plans")
    .select("duration_days")
    .eq("id", planId)
    .eq("gym_id", gymId)
    .maybeSingle();

  if (!plan) {
    return null;
  }
  return computeExpiryDate(joiningDate, plan.duration_days);
}

export async function createMemberAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }

  const supabase = await createClient();
  const planId = parsed.data.membership_plan_id || undefined;
  const expiryDate = await resolveExpiryDate(
    supabase,
    ctx.gym!.id,
    planId,
    parsed.data.joining_date,
    parsed.data.expiry_date || undefined
  );

  const { data, error } = await supabase
    .from("members")
    .insert({
      gym_id: ctx.gym!.id,
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      membership_plan_id: planId ?? null,
      joining_date: parsed.data.joining_date,
      expiry_date: expiryDate,
      payment_status: parsed.data.payment_status,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.message.includes("members_gym_id_email_key") || error.message.includes("duplicate")) {
      return { ok: false, error: "A member with this email already exists in your gym." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/members");
  revalidatePath("/dashboard");
  return { ok: true, data: { id: data.id } };
}

export async function updateMemberAction(
  memberId: string,
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }

  const supabase = await createClient();
  const planId = parsed.data.membership_plan_id || undefined;
  const expiryDate = await resolveExpiryDate(
    supabase,
    ctx.gym!.id,
    planId,
    parsed.data.joining_date,
    parsed.data.expiry_date || undefined
  );

  const { error } = await supabase
    .from("members")
    .update({
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      membership_plan_id: planId ?? null,
      joining_date: parsed.data.joining_date,
      expiry_date: expiryDate,
      payment_status: parsed.data.payment_status,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    })
    .eq("id", memberId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    if (error.message.includes("members_gym_id_email_key") || error.message.includes("duplicate")) {
      return { ok: false, error: "Another member with this email already exists in your gym." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/members");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function toggleMemberStatusAction(
  memberId: string,
  status: "active" | "inactive"
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const supabase = await createClient();

  const { error } = await supabase
    .from("members")
    .update({ status })
    .eq("id", memberId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/members");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function createMemberInvitationAction(
  memberId: string
): Promise<ActionResult<{ token: string; path: string }>> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const supabase = await createClient();

  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id, email, full_name, user_id")
    .eq("id", memberId)
    .eq("gym_id", ctx.gym!.id)
    .maybeSingle();

  if (memberError || !member) {
    return { ok: false, error: "Member not found in your gym." };
  }

  if (member.user_id) {
    return { ok: false, error: "This member has already activated their portal account." };
  }

  // Revoke any previous pending invitations for this member
  await supabase
    .from("member_invitations")
    .update({ status: "revoked" })
    .eq("gym_id", ctx.gym!.id)
    .eq("member_id", member.id)
    .eq("status", "pending");

  const { data: invite, error: inviteError } = await supabase
    .from("member_invitations")
    .insert({
      gym_id: ctx.gym!.id,
      member_id: member.id,
      email: member.email,
      full_name: member.full_name,
      role: "member",
      created_by: ctx.userId,
    })
    .select("token")
    .single();

  if (inviteError || !invite) {
    return { ok: false, error: inviteError?.message ?? "Failed to create invitation." };
  }

  revalidatePath("/dashboard/members");
  return {
    ok: true,
    data: {
      token: invite.token,
      path: `/g/${ctx.gym!.slug}/register?invite=${invite.token}`,
    },
  };
}
