"use server";

import { revalidatePath } from "next/cache";
import { requireGymOwnerContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { statementRangeSchema } from "@/lib/validations";
import { generateGymStatement } from "@/lib/statements";
import type { ActionResult } from "./auth-actions";

export async function generateCustomStatementAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireGymOwnerContext();
  const parsed = statementRangeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Choose a valid statement date range.",
    };
  }
  if (!ctx.gym) {
    return { ok: false, error: "Gym account is unavailable." };
  }

  try {
    const supabase = await createClient();
    const statement = await generateGymStatement(
      supabase,
      {
        id: ctx.gym.id,
        name: ctx.gym.name,
        time_zone: ctx.gym.time_zone,
      },
      parsed.data,
      "custom",
      ctx.userId
    );
    revalidatePath("/dashboard/reports");
    return { ok: true, data: { id: statement.id } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not generate the statement.",
    };
  }
}
