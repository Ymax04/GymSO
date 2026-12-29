import { requireGymOwnerContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type ExportRow = Record<string, string | number | null>;

async function fetchAllPages<T>(
  readPage: (from: number, to: number) => Promise<{
    data: T[] | null;
    error: { message: string } | null;
  }>
): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await readPage(offset, offset + 999);
    if (error) throw new Error(error.message);
    if (!data) throw new Error("The database returned no export data.");
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

function csvCell(value: string | number | null): string {
  let text = String(value ?? "");
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(columns: string[], rows: ExportRow[]): string {
  return `\uFEFF${[columns, ...rows.map((row) => columns.map((column) => row[column] ?? ""))]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")}`;
}

function xmlEscape(value: string | number | null): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toExcelXml(sheetName: string, columns: string[], rows: ExportRow[]): string {
  const xmlRows = [columns, ...rows.map((row) => columns.map((column) => row[column] ?? ""))]
    .map(
      (row) =>
        `<Row>${row
          .map((cell) => `<Cell><Data ss:Type="String">${xmlEscape(cell)}</Data></Cell>`)
          .join("")}</Row>`
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${xmlEscape(sheetName)}"><Table>${xmlRows}</Table></Worksheet>
</Workbook>`;
}

async function getExportRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  dataset: string,
  gymId: string
): Promise<{ columns: string[]; rows: ExportRow[] }> {
  if (dataset === "attendance") {
    type Raw = {
      id: string;
      member_id: string;
      check_in_date: string;
      checked_in_at: string;
      checked_out_at: string | null;
      recorded_by: string | null;
      notes: string | null;
      member: { full_name: string; email: string } | null;
    };
    const rows = await fetchAllPages<Raw>(async (from, to) => {
      const { data, error } = await supabase
        .from("attendance")
        .select("id, member_id, check_in_date, checked_in_at, checked_out_at, recorded_by, notes, member:members(full_name, email)")
        .eq("gym_id", gymId)
        .order("checked_in_at", { ascending: true })
        .range(from, to);
      return { data: data as Raw[] | null, error };
    });
    const columns = ["id", "member_id", "member_name", "member_email", "check_in_date", "checked_in_at", "checked_out_at", "recorded_by", "notes"];
    return {
      columns,
      rows: rows.map((row) => ({
        id: row.id,
        member_id: row.member_id,
        member_name: row.member?.full_name ?? "",
        member_email: row.member?.email ?? "",
        check_in_date: row.check_in_date,
        checked_in_at: row.checked_in_at,
        checked_out_at: row.checked_out_at,
        recorded_by: row.recorded_by,
        notes: row.notes,
      })),
    };
  }

  if (dataset === "members") {
    type Raw = {
      id: string;
      user_id: string | null;
      username: string | null;
      membership_plan_id: string | null;
      full_name: string;
      email: string;
      phone: string | null;
      joining_date: string;
      expiry_date: string | null;
      payment_status: string;
      status: string;
      notes: string | null;
      created_at: string;
      updated_at: string;
    };
    const columns = ["id", "user_id", "username", "membership_plan_id", "full_name", "email", "phone", "joining_date", "expiry_date", "payment_status", "status", "notes", "created_at", "updated_at"];
    const rows = await fetchAllPages<Raw>(async (from, to) => {
      const { data, error } = await supabase
        .from("members")
        .select(columns.join(","))
        .eq("gym_id", gymId)
        .order("created_at", { ascending: true })
        .range(from, to);
      return { data: data as Raw[] | null, error };
    });
    return { columns, rows: rows.map((row) => ({ ...row })) };
  }

  if (dataset === "payments") {
    type Raw = {
      id: string;
      member_id: string;
      membership_plan_id: string | null;
      amount: number;
      currency: string;
      payment_date: string;
      payment_method: string;
      payment_status: string;
      reference_note: string | null;
      recorded_by: string | null;
      created_at: string;
      updated_at: string;
      member: { full_name: string; email: string } | null;
      membership_plan: { name: string } | null;
    };
    const rows = await fetchAllPages<Raw>(async (from, to) => {
      const { data, error } = await supabase
        .from("payments")
        .select("id, member_id, membership_plan_id, amount, currency, payment_date, payment_method, payment_status, reference_note, recorded_by, created_at, updated_at, member:members(full_name, email), membership_plan:membership_plans(name)")
        .eq("gym_id", gymId)
        .order("payment_date", { ascending: true })
        .range(from, to);
      return { data: data as Raw[] | null, error };
    });
    const columns = ["id", "member_id", "member_name", "member_email", "membership_plan_id", "membership_plan", "amount", "currency", "payment_date", "payment_method", "payment_status", "reference_note", "recorded_by", "created_at", "updated_at"];
    return {
      columns,
      rows: rows.map((row) => ({
        id: row.id,
        member_id: row.member_id,
        member_name: row.member?.full_name ?? "",
        member_email: row.member?.email ?? "",
        membership_plan_id: row.membership_plan_id,
        membership_plan: row.membership_plan?.name ?? "",
        amount: row.amount,
        currency: row.currency,
        payment_date: row.payment_date,
        payment_method: row.payment_method,
        payment_status: row.payment_status,
        reference_note: row.reference_note,
        recorded_by: row.recorded_by,
        created_at: row.created_at,
        updated_at: row.updated_at,
      })),
    };
  }

  throw new Error("Unsupported export dataset.");
}

export async function GET(request: Request) {
  const ctx = await requireGymOwnerContext();
  const url = new URL(request.url);
  const dataset = url.searchParams.get("dataset") ?? "";
  const format = url.searchParams.get("format") ?? "csv";
  if (!["attendance", "members", "payments"].includes(dataset)) {
    return Response.json({ error: "Select attendance, members, or payments." }, { status: 400 });
  }
  if (!["csv", "excel"].includes(format)) {
    return Response.json({ error: "Select CSV or Excel format." }, { status: 400 });
  }

  try {
    const { columns, rows } = await getExportRows(
      await createClient(),
      dataset,
      ctx.gym!.id
    );
    const body =
      format === "csv"
        ? toCsv(columns, rows)
        : toExcelXml(dataset, columns, rows);
    const contentType =
      format === "csv"
        ? "text/csv; charset=utf-8"
        : "application/vnd.ms-excel; charset=utf-8";
    const extension = format === "csv" ? "csv" : "xls";

    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${dataset}-${new Date().toISOString().slice(0, 10)}.${extension}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Export failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
