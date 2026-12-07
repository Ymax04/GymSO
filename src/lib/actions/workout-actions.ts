"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireMemberPortalContext, requireStaffContext } from "@/lib/auth";
import {
  dietAssignmentSchema,
  dietPlanSchema,
  workoutAssignmentSchema,
  workoutLogSchema,
  workoutPlanSchema,
} from "@/lib/validations";
import { getTodayIsoDate } from "@/lib/utils";
import type { ActionResult } from "./auth-actions";

export async function createDietPlanAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = dietPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid diet plan" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("diet_plans")
    .insert({
      gym_id: ctx.gym!.id,
      created_by: ctx.userId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      chart: parsed.data.chart,
      is_active: parsed.data.is_active,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  return { ok: true, data: { id: data.id } };
}

export async function assignDietPlanAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = dietAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid diet assignment" };
  }

  const supabase = await createClient();
  const [{ data: member }, { data: plan }] = await Promise.all([
    supabase
      .from("members")
      .select("id")
      .eq("id", parsed.data.member_id)
      .eq("gym_id", ctx.gym!.id)
      .maybeSingle(),
    supabase
      .from("diet_plans")
      .select("id")
      .eq("id", parsed.data.diet_plan_id)
      .eq("gym_id", ctx.gym!.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (!member || !plan) {
    return { ok: false, error: "Member or active diet plan not found in your gym." };
  }

  const { error } = await supabase.from("diet_assignments").insert({
    gym_id: ctx.gym!.id,
    member_id: member.id,
    diet_plan_id: plan.id,
    assigned_by: ctx.userId,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date || null,
    status: "active",
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  revalidatePath(`/g/${ctx.gym!.slug}/portal`);
  return { ok: true };
}

export async function createWorkoutPlanAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = workoutPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid workout plan" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("workout_plans").insert({
    gym_id: ctx.gym!.id,
    created_by: ctx.userId,
    title: parsed.data.title,
    description: parsed.data.description || null,
    difficulty: parsed.data.difficulty,
    schedule: parsed.data.schedule,
    is_active: parsed.data.is_active,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  return { ok: true };
}

export async function updateWorkoutPlanAction(
  planId: string,
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = workoutPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid workout plan" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_plans")
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
      difficulty: parsed.data.difficulty,
      schedule: parsed.data.schedule,
      is_active: parsed.data.is_active,
    })
    .eq("id", planId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  return { ok: true };
}

export async function deleteWorkoutPlanAction(
  planId: string
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const supabase = await createClient();

  const { error } = await supabase
    .from("workout_plans")
    .delete()
    .eq("id", planId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  return { ok: true };
}

export async function assignWorkoutPlanAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const parsed = workoutAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid assignment" };
  }

  const supabase = await createClient();

  // Verify member & plan both belong to ctx.gym.id
  const [{ data: member }, { data: plan }] = await Promise.all([
    supabase
      .from("members")
      .select("id")
      .eq("id", parsed.data.member_id)
      .eq("gym_id", ctx.gym!.id)
      .maybeSingle(),
    supabase
      .from("workout_plans")
      .select("id")
      .eq("id", parsed.data.workout_plan_id)
      .eq("gym_id", ctx.gym!.id)
      .maybeSingle(),
  ]);

  if (!member || !plan) {
    return { ok: false, error: "Member or workout plan not found in your gym." };
  }

  const { error } = await supabase.from("workout_assignments").insert({
    gym_id: ctx.gym!.id,
    member_id: member.id,
    workout_plan_id: plan.id,
    assigned_by: ctx.userId,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date || null,
    status: "active",
    notes: parsed.data.notes || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  revalidatePath(`/g/${ctx.gym!.slug}/portal/workouts`);
  return { ok: true };
}

export async function updateAssignmentStatusAction(
  assignmentId: string,
  status: "active" | "completed" | "archived"
): Promise<ActionResult> {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const supabase = await createClient();

  const { error } = await supabase
    .from("workout_assignments")
    .update({ status })
    .eq("id", assignmentId)
    .eq("gym_id", ctx.gym!.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/workouts");
  return { ok: true };
}

export async function markWorkoutCompletedAction(
  slug: string,
  input: unknown
): Promise<ActionResult> {
  const { gym, member } = await requireMemberPortalContext(slug);
  const parsed = workoutLogSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid workout log" };
  }

  const supabase = await createClient();

  const { data: assignment } = await supabase
    .from("workout_assignments")
    .select("id, workout_plan_id")
    .eq("id", parsed.data.workout_assignment_id)
    .eq("gym_id", gym.id)
    .eq("member_id", member.id)
    .maybeSingle();

  if (!assignment) {
    return { ok: false, error: "Workout assignment not found for your account." };
  }

  const { error } = await supabase.from("workout_logs").insert({
    gym_id: gym.id,
    member_id: member.id,
    workout_assignment_id: assignment.id,
    workout_plan_id: assignment.workout_plan_id,
    day_label: parsed.data.day_label,
    completed_date: parsed.data.completed_date || getTodayIsoDate(),
    notes: parsed.data.notes || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/g/${slug}/portal`);
  revalidatePath(`/g/${slug}/portal/workouts`);
  return { ok: true };
}
