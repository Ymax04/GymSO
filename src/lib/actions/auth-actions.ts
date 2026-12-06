"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createGymSchema } from "@/lib/validations";

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function signOutAction(redirectTo = "/login") {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(redirectTo);
}

export async function completeOwnerOnboardingAction(input: {
  gymName: string;
  gymSlug: string;
  ownerName: string;
  phone?: string;
}): Promise<ActionResult<{ gym_id: string; gym_slug: string }>> {
  const parsed = createGymSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid gym details" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in first." };
  }

  const { data, error } = await supabase.rpc("create_gym_for_owner", {
    p_gym_name: parsed.data.gymName,
    p_gym_slug: parsed.data.gymSlug,
    p_owner_name: parsed.data.ownerName,
    p_phone: parsed.data.phone || null,
  });

  if (error) {
    if (error.message.includes("duplicate key") || error.message.includes("gyms_slug_key")) {
      return { ok: false, error: "That gym URL slug is already taken. Please choose another." };
    }
    return { ok: false, error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return { ok: true, data: row };
}

export async function acceptInvitationAction(input: {
  token: string;
  fullName?: string;
  phone?: string;
}): Promise<ActionResult<{ gym_id: string; gym_slug: string; role: string }>> {
  if (!input.token.trim()) {
    return { ok: false, error: "Invitation token is missing." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in or register first." };
  }

  const { data, error } = await supabase.rpc("accept_invitation", {
    p_token: input.token.trim(),
    p_full_name: input.fullName?.trim() || null,
    p_phone: input.phone?.trim() || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return { ok: true, data: row };
}
