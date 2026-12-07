"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasSupabaseAdminEnv } from "@/lib/supabase/admin";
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

export async function registerInvitedAccountAction(input: {
  token: string;
  password: string;
  fullName?: string;
  phone?: string;
}): Promise<ActionResult<{ gym_slug: string; role: "member" | "trainer" }>> {
  const token = input.token.trim();
  const password = input.password;
  if (!token || password.length < 8 || password.length > 128) {
    return { ok: false, error: "Invitation token or password is invalid." };
  }
  if (!hasSupabaseAdminEnv()) {
    return {
      ok: false,
      error: "Member account activation is unavailable. Configure SUPABASE_SERVICE_ROLE_KEY on the server.",
    };
  }

  const supabase = await createClient();
  const { data: previewData, error: previewError } = await supabase.rpc(
    "get_invitation_preview",
    { p_token: token }
  );
  const preview = Array.isArray(previewData) ? previewData[0] : previewData;
  const invitationRole =
    preview?.role === "member" || preview?.role === "trainer"
      ? preview.role
      : null;
  if (
    previewError ||
    !preview ||
    !invitationRole ||
    preview.status !== "pending"
  ) {
    return {
      ok: false,
      error: previewError?.message ?? "This member invitation is invalid, expired, or already used.",
    };
  }

  const cleanName = input.fullName?.trim().slice(0, 100) || preview.full_name || "";
  const cleanPhone = input.phone?.trim().slice(0, 30) || "";
  const admin = createAdminClient();
  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: preview.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: cleanName, phone: cleanPhone },
  });
  if (authError || !authData.user) {
    return { ok: false, error: authError?.message ?? "Could not create the member account." };
  }

  const { data: gymSlug, error: acceptError } = await admin.rpc(
    "accept_member_invitation_as_admin",
    {
      p_token: token,
      p_user_id: authData.user.id,
      p_full_name: cleanName || null,
      p_phone: cleanPhone || null,
    }
  );

  if (acceptError || !gymSlug) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(authData.user.id);
    return {
      ok: false,
      error: cleanupError
        ? `${acceptError?.message ?? "Could not accept this invitation."} Account cleanup failed: ${cleanupError.message}`
        : acceptError?.message ?? "Could not accept this invitation.",
    };
  }

  return {
    ok: true,
    data: { gym_slug: gymSlug, role: invitationRole },
  };
}
