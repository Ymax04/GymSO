import { requireSuperAdminContext } from "@/lib/auth";
import { createAdminClient, hasSupabaseAdminEnv } from "@/lib/supabase/admin";

const TENANT_TABLES = [
  "profiles",
  "membership_plans",
  "members",
  "member_invitations",
  "attendance",
  "payments",
  "workout_plans",
  "workout_assignments",
  "workout_logs",
  "workout_completions",
  "diet_plans",
  "diet_assignments",
  "gym_statements",
] as const;

async function fetchAllTenantRows(
  admin: ReturnType<typeof createAdminClient>,
  table: (typeof TENANT_TABLES)[number],
  gymId: string
): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin
      .from(table)
      .select("*")
      .eq("gym_id", gymId)
      .order("id", { ascending: true })
      .range(offset, offset + 999);

    if (error) throw new Error(`Could not export ${table}: ${error.message}`);
    if (!data) throw new Error(`The database returned no ${table} rows.`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ gymId: string }> }
) {
  await requireSuperAdminContext();
  const { gymId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(gymId)) {
    return Response.json({ error: "Invalid gym identifier." }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return Response.json({ error: "Recovery export is not configured on the server." }, { status: 503 });
  }

  try {
    const admin = createAdminClient();
    const { data: gym, error: gymError } = await admin
      .from("gyms")
      .select("*")
      .eq("id", gymId)
      .maybeSingle();

    if (gymError) throw new Error(`Could not read gym: ${gymError.message}`);
    if (!gym) return Response.json({ error: "Gym not found." }, { status: 404 });

    const tables = Object.fromEntries(
      await Promise.all(
        TENANT_TABLES.map(async (table) => [
          table,
          await fetchAllTenantRows(admin, table, gymId),
        ])
      )
    );
    const payload = {
      format: "gymso-gym-recovery-export-v1",
      exported_at: new Date().toISOString(),
      gym,
      tables,
      note: "This JSON export contains database rows only. PDF statements and storage files are separate.",
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="gymso-${gymId}-recovery-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Recovery export failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
