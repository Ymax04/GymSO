import { createAdminClient, hasSupabaseAdminEnv } from "@/lib/supabase/admin";
import {
  generateGymStatement,
  getMostRecentCompletedWeek,
} from "@/lib/statements";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "Weekly statement scheduler is not configured." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!hasSupabaseAdminEnv()) {
    return Response.json({ error: "Server-side statement generation is not configured." }, { status: 503 });
  }

  const admin = createAdminClient();
  const gyms: Array<{ id: string; name: string; time_zone: string }> = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin
      .from("gyms")
      .select("id, name, time_zone")
      .order("id", { ascending: true })
      .range(offset, offset + 999);

    if (error) {
      return Response.json({ error: `Could not list gyms for statements: ${error.message}` }, { status: 500 });
    }
    if (!data) {
      return Response.json({ error: "Gym query returned no result." }, { status: 500 });
    }
    gyms.push(...(data as typeof gyms));
    if (data.length < 1000) break;
  }

  let generated = 0;
  const failures: Array<{ gym_id: string; error: string }> = [];

  for (const gym of gyms) {
    try {
      const period = getMostRecentCompletedWeek(new Date(), gym.time_zone);
      const { data: existing, error: existingError } = await admin
        .from("gym_statements")
        .select("id")
        .eq("gym_id", gym.id)
        .eq("period_start", period.from)
        .eq("period_end", period.to)
        .eq("report_type", "weekly")
        .maybeSingle();

      if (existingError) throw new Error(existingError.message);
      if (existing) continue;

      await generateGymStatement(admin, gym, period, "weekly", null);
      generated += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Statement generation failed.";
      console.error(`Weekly statement generation failed for gym ${gym.id}: ${message}`);
      failures.push({ gym_id: gym.id, error: message });
    }
  }

  return Response.json(
    { generated, failed: failures.length, failures },
    { status: failures.length > 0 ? 500 : 200 }
  );
}
