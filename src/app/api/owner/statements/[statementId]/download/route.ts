import { requireGymOwnerContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ statementId: string }> }
) {
  const ctx = await requireGymOwnerContext();
  const { statementId } = await context.params;
  const supabase = await createClient();
  const { data: statement, error: statementError } = await supabase
    .from("gym_statements")
    .select("id, storage_path, period_start, period_end")
    .eq("id", statementId)
    .eq("gym_id", ctx.gym!.id)
    .maybeSingle();

  if (statementError) {
    return Response.json({ error: `Could not load statement: ${statementError.message}` }, { status: 500 });
  }
  if (!statement) {
    return Response.json({ error: "Statement not found." }, { status: 404 });
  }

  const { data: pdf, error: downloadError } = await supabase.storage
    .from("gym-statements")
    .download(statement.storage_path);

  if (downloadError || !pdf) {
    return Response.json(
      { error: `Could not download statement: ${downloadError?.message ?? "No PDF data returned"}` },
      { status: 500 }
    );
  }

  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="gym-statement-${statement.period_start}-to-${statement.period_end}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
