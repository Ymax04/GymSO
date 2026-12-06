"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdminContext } from "@/lib/auth";
import { adminGymUpdateSchema } from "@/lib/validations";
import type { ActionResult } from "./auth-actions";

export async function updateGymAccountAction(
  input: unknown
): Promise<ActionResult> {
  await requireSuperAdminContext();
  const parsed = adminGymUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("gyms")
    .update({
      subscription_plan: parsed.data.subscription_plan,
      subscription_status: parsed.data.subscription_status,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.gym_id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  return { ok: true };
}
