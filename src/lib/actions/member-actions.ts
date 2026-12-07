"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import { createMemberAccountSchema, memberSchema } from "@/lib/validations";
import { computeExpiryDate, getMemberLoginEmail } from "@/lib/utils";
import { createAdminClient, hasSupabaseAdminEnv } from "@/lib/supabase/admin";
import type { ActionResult } from "./auth-actions";

async function resolveExpiryDate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  gymId: string,
  planId: string | undefined,
  joiningDate: string,
  explicitExpiry: string | undefined
): Promise<{ expiryDate: string | null; validPlan: boolean }> {
  if (!planId) {
    return { expiryDate: explicitExpiry ?? null, validPlan: true };
  }
  const { data: plan } = await supabase
    .from("membership_plans")
    .select("duration_days")
    .eq("id", planId)
    .eq("gym_id", gymId)
    .maybeSingle();

  if (!plan) {
    return { expiryDate: null, validPlan: false };
  }
  return {
    expiryDate: explicitExpiry || computeExpiryDate(joiningDate, plan.duration_days),
    validPlan: true,
  };
}

export async function createMemberAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = createMemberAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }
  if (!hasSupabaseAdminEnv()) {
    return {
      ok: false,
      error: "Member login setup is unavailable. Configure SUPABASE_SERVICE_ROLE_KEY on the server.",
    };
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  const assignedTrainerId = parsed.data.assigned_trainer_id || null;
  if (assignedTrainerId) {
    const { data: trainer } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", assignedTrainerId)
      .eq("gym_id", ctx.gym!.id)
      .in("role", ["gym_owner", "trainer"])
      .eq("is_active", true)
      .maybeSingle();
    if (!trainer) {
      return { ok: false, error: "Select an active owner or trainer from your gym." };
    }
  }
  const planId = parsed.data.membership_plan_id || undefined;
  const expiryResult = await resolveExpiryDate(
    supabase,
    ctx.gym!.id,
    planId,
    parsed.data.joining_date,
    parsed.data.expiry_date || undefined
  );
  if (!expiryResult.validPlan) {
    return { ok: false, error: "Selected membership plan does not belong to your gym." };
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      gym_id: ctx.gym!.id,
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      username: parsed.data.username,
      assigned_trainer_id: assignedTrainerId,
      phone: parsed.data.phone || null,
      membership_plan_id: planId ?? null,
      joining_date: parsed.data.joining_date,
      expiry_date: expiryResult.expiryDate,
      payment_status: parsed.data.payment_status,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.message.includes("members_gym_id_email_key") || error.message.includes("duplicate")) {
      return { ok: false, error: "This email address or username is already in use in your gym." };
    }
    return { ok: false, error: error.message };
  }

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: getMemberLoginEmail(ctx.gym!.id, parsed.data.username),
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (authError || !authData.user) {
    const { error: cleanupError } = await admin
      .from("members")
      .delete()
      .eq("id", data.id)
      .eq("gym_id", ctx.gym!.id);
    return {
      ok: false,
      error: cleanupError
        ? `Could not create the member login (${authError?.message ?? "Auth user was not returned"}); also failed to remove the incomplete member record: ${cleanupError.message}`
        : authError?.message ?? "Could not create the member login.",
    };
  }

  const { error: linkError } = await supabase.rpc("link_member_auth_account", {
    p_member_id: data.id,
    p_user_id: authData.user.id,
    p_username: parsed.data.username,
  });

  if (linkError) {
    const { error: authCleanupError } = await admin.auth.admin.deleteUser(authData.user.id);
    const { error: memberCleanupError } = await admin
      .from("members")
      .delete()
      .eq("id", data.id)
      .eq("gym_id", ctx.gym!.id);
    const cleanupErrors = [
      authCleanupError?.message,
      memberCleanupError?.message,
    ].filter(Boolean);
    return {
      ok: false,
      error: cleanupErrors.length
        ? `${linkError.message} Cleanup also failed: ${cleanupErrors.join("; ")}`
        : linkError.message,
    };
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
  const assignedTrainerId = parsed.data.assigned_trainer_id || null;
  if (assignedTrainerId) {
    const { data: trainer } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", assignedTrainerId)
      .eq("gym_id", ctx.gym!.id)
      .in("role", ["gym_owner", "trainer"])
      .eq("is_active", true)
      .maybeSingle();
    if (!trainer) {
      return { ok: false, error: "Select an active owner or trainer from your gym." };
    }
  }
  const planId = parsed.data.membership_plan_id || undefined;
  const expiryResult = await resolveExpiryDate(
    supabase,
    ctx.gym!.id,
    planId,
    parsed.data.joining_date,
    parsed.data.expiry_date || undefined
  );
  if (!expiryResult.validPlan) {
    return { ok: false, error: "Selected membership plan does not belong to your gym." };
  }

  const { error } = await supabase
    .from("members")
    .update({
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      assigned_trainer_id: assignedTrainerId,
      phone: parsed.data.phone || null,
      membership_plan_id: planId ?? null,
      joining_date: parsed.data.joining_date,
      expiry_date: expiryResult.expiryDate,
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
