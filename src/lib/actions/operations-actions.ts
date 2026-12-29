"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  requireGymOwnerContext,
  requireMemberPortalContext,
  requireStaffContext,
} from "@/lib/auth";
import { attendanceSchema, paymentSchema } from "@/lib/validations";
import { getTodayIsoDate } from "@/lib/utils";
import type { PaymentStatus } from "@/types/database";
import type { ActionResult } from "./auth-actions";

export async function recordAttendanceAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = attendanceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid check-in" };
  }
  const supabase = await createClient();

  const { data: member } = await supabase
    .from("members")
    .select("id, status")
    .eq("id", parsed.data.member_id)
    .eq("gym_id", ctx.gym!.id)
    .maybeSingle();

  if (!member) {
    return { ok: false, error: "Member does not belong to your gym." };
  }

  if (member.status === "inactive") {
    return { ok: false, error: "Cannot check in an inactive member. Reactivate them first." };
  }

  const checkInDate = parsed.data.check_in_date || getTodayIsoDate();

  const { error } = await supabase.from("attendance").insert({
    gym_id: ctx.gym!.id,
    member_id: member.id,
    check_in_date: checkInDate,
    recorded_by: ctx.userId,
    notes: parsed.data.notes || null,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "This member already has an active gym visit." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/attendance");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function getLiveGymCrowdCountAction(
  slug: string
): Promise<ActionResult<{ count: number }>> {
  await requireMemberPortalContext(slug);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_gym_crowd_count");

  if (error) {
    return { ok: false, error: error.message };
  }
  if (typeof data !== "number" || !Number.isInteger(data) || data < 0) {
    return { ok: false, error: "The live crowd count returned an invalid response." };
  }

  return { ok: true, data: { count: data } };
}

export async function memberCheckInAction(
  slug: string
): Promise<ActionResult> {
  const { gym } = await requireMemberPortalContext(slug);
  const supabase = await createClient();
  const { error } = await supabase.rpc("member_check_in", {
    p_gym_slug: gym.slug,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/g/${gym.slug}/portal`);
  revalidatePath(`/g/${gym.slug}/portal/attendance`);
  revalidatePath("/dashboard/attendance");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function memberCheckOutAction(
  slug: string
): Promise<ActionResult> {
  const { gym } = await requireMemberPortalContext(slug);
  const supabase = await createClient();
  const { error } = await supabase.rpc("member_check_out", {
    p_gym_slug: gym.slug,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/g/${gym.slug}/portal`);
  revalidatePath(`/g/${gym.slug}/portal/attendance`);
  revalidatePath("/dashboard/attendance");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function recordPaymentAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payment details" };
  }

  const supabase = await createClient();

  // Verify member belongs to this gym
  const { data: member } = await supabase
    .from("members")
    .select("id")
    .eq("id", parsed.data.member_id)
    .eq("gym_id", ctx.gym!.id)
    .maybeSingle();

  if (!member) {
    return { ok: false, error: "Member does not belong to your gym." };
  }

  // Verify plan belongs to this gym if supplied
  let planId: string | null = null;
  if (parsed.data.membership_plan_id) {
    const { data: plan } = await supabase
      .from("membership_plans")
      .select("id")
      .eq("id", parsed.data.membership_plan_id)
      .eq("gym_id", ctx.gym!.id)
      .maybeSingle();
    if (!plan) {
      return { ok: false, error: "Selected plan does not belong to your gym." };
    }
    planId = plan.id;
  }

  const { error } = await supabase.from("payments").insert({
    gym_id: ctx.gym!.id,
    member_id: member.id,
    membership_plan_id: planId,
    amount: parsed.data.amount,
    currency: parsed.data.currency,
    payment_date: parsed.data.payment_date,
    payment_method: parsed.data.payment_method,
    payment_status: parsed.data.payment_status,
    reference_note: parsed.data.reference_note || null,
    recorded_by: ctx.userId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  if (parsed.data.sync_member_status && parsed.data.payment_status !== "refunded") {
    await supabase
      .from("members")
      .update({ payment_status: parsed.data.payment_status })
      .eq("id", member.id)
      .eq("gym_id", ctx.gym!.id);
  }

  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/members");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function updatePaymentStatusAction(
  paymentId: string,
  status: PaymentStatus
): Promise<ActionResult> {
  const ctx = await requireGymOwnerContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("payments")
    .update({ payment_status: status })
    .eq("id", paymentId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard");
  return { ok: true };
}
