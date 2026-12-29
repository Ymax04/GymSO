import type { SupabaseClient } from "@supabase/supabase-js";

type GymForStatement = {
  id: string;
  name: string;
  time_zone: string;
};

type MemberRef = { full_name: string; email?: string | null } | null;

type AttendanceStatementRow = {
  check_in_date: string;
  checked_in_at: string;
  checked_out_at: string | null;
  notes: string | null;
  member: MemberRef;
};

type PaymentStatementRow = {
  payment_date: string;
  amount: number | string;
  currency: string;
  payment_method: string;
  payment_status: string;
  reference_note: string | null;
  member: MemberRef;
};

type MembershipStatementRow = {
  full_name: string;
  email: string;
  status: string;
  joining_date: string;
  expiry_date: string | null;
  created_at: string;
  updated_at: string;
  membership_plan: { name: string } | null;
};

export function normalizeStatementTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return timeZone;
  } catch {
    return "UTC";
  }
}

export interface StatementRange {
  from: string;
  to: string;
}

async function fetchAllPages<T>(
  readPage: (from: number, to: number) => Promise<{
    data: T[] | null;
    error: { message: string } | null;
  }>
): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await readPage(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data) throw new Error("The database returned no statement data.");
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

function dateOffset(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function getLocalDate(date: Date, timeZone: string): string {
  timeZone = normalizeStatementTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getMostRecentCompletedWeek(
  now: Date,
  timeZone: string
): StatementRange {
  timeZone = normalizeStatementTimeZone(timeZone);
  const localDate = getLocalDate(now, timeZone);
  const dayOfWeek = new Date(`${localDate}T00:00:00.000Z`).getUTCDay();
  const daysBackToSunday = dayOfWeek === 0 ? 7 : dayOfWeek;
  const to = dateOffset(localDate, -daysBackToSunday);
  return { from: dateOffset(to, -6), to };
}

function localMidnightAsUtc(date: string, timeZone: string): string {
  timeZone = normalizeStatementTimeZone(timeZone);
  const [year, month, day] = date.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  let guess = target;

  for (let index = 0; index < 3; index += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const represented = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second)
    );
    guess += target - represented;
  }

  return new Date(guess).toISOString();
}

function formatLocalDateTime(value: string | null, timeZone: string): string {
  if (!value) return "Still checked in";
  timeZone = normalizeStatementTimeZone(timeZone);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatLocalDate(value: string, timeZone: string): string {
  timeZone = normalizeStatementTimeZone(timeZone);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(value));
}

function toPdfSafeText(value: string): string {
  return value
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLine(value: string, maxLength = 100): string[] {
  const result: string[] = [];
  let remaining = value;
  while (remaining.length > maxLength) {
    let breakAt = remaining.lastIndexOf(" ", maxLength);
    if (breakAt < 1) breakAt = maxLength;
    result.push(remaining.slice(0, breakAt));
    remaining = remaining.slice(breakAt).trimStart();
  }
  result.push(remaining);
  return result;
}

export function buildStatementPdf(lines: string[]): Uint8Array {
  const encoder = new TextEncoder();
  const pages: string[][] = [];
  for (let index = 0; index < lines.length; index += 52) {
    pages.push(lines.slice(index, index + 52));
  }
  if (pages.length === 0) pages.push([]);

  const objects: string[] = [];
  const addObject = (value: string) => {
    objects.push(value);
    return objects.length;
  };
  const catalogRef = addObject("");
  const pagesRef = addObject("");
  const fontRef = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");
  const pageRefs: number[] = [];

  for (const pageLines of pages) {
    const text = [
      "BT",
      "/F1 9 Tf",
      "46 752 Td",
      "12 TL",
      ...pageLines.flatMap((line) => [`(${toPdfSafeText(line)}) Tj`, "T*"]),
      "ET",
    ].join("\n");
    const contentRef = addObject(
      `<< /Length ${encoder.encode(text).length} >>\nstream\n${text}\nendstream`
    );
    const pageRef = addObject(
      `<< /Type /Page /Parent ${pagesRef} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRef} 0 R >> >> /Contents ${contentRef} 0 R >>`
    );
    pageRefs.push(pageRef);
  }

  objects[catalogRef - 1] = `<< /Type /Catalog /Pages ${pagesRef} 0 R >>`;
  objects[pagesRef - 1] = `<< /Type /Pages /Kids [${pageRefs.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageRefs.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogRef} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return encoder.encode(pdf);
}

function statementLines(input: {
  gym: GymForStatement;
  range: StatementRange;
  attendance: AttendanceStatementRow[];
  payments: PaymentStatementRow[];
  memberships: MembershipStatementRow[];
}): string[] {
  const { gym, range, attendance, payments, memberships } = input;
  const lines = [
    `${gym.name} - GYM STATEMENT`,
    `Period: ${range.from} through ${range.to}`,
    `Timezone: ${gym.time_zone}`,
    `Generated: ${new Date().toISOString()}`,
    "",
    `ATTENDANCE (${attendance.length})`,
  ];

  if (attendance.length === 0) lines.push("No attendance records in this period.");
  for (const record of attendance) {
    lines.push(
      `${formatLocalDate(record.checked_in_at, gym.time_zone)} | ${record.member?.full_name ?? "Member"} | In: ${formatLocalDateTime(record.checked_in_at, gym.time_zone)} | Out: ${formatLocalDateTime(record.checked_out_at, gym.time_zone)}${record.notes ? ` | Note: ${record.notes}` : ""}`
    );
  }

  lines.push("", `PAYMENT TRANSACTIONS (${payments.length})`);
  if (payments.length === 0) lines.push("No payment transactions in this period.");
  for (const payment of payments) {
    lines.push(
      `${payment.payment_date} | ${payment.member?.full_name ?? "Member"} | ${payment.currency} ${payment.amount} | ${payment.payment_method} | ${payment.payment_status}${payment.reference_note ? ` | ${payment.reference_note}` : ""}`
    );
  }

  lines.push("", `MEMBERSHIP ACTIVITY (${memberships.length})`);
  if (memberships.length === 0) lines.push("No membership activity in this period.");
  for (const member of memberships) {
    lines.push(
      `${member.full_name} | ${member.membership_plan?.name ?? "No plan"} | Status: ${member.status} | Joined: ${member.joining_date} | Expiry: ${member.expiry_date ?? "None"} | Updated: ${formatLocalDateTime(member.updated_at, gym.time_zone)}`
    );
  }

  lines.push(
    "",
    "This statement is a report of database records; it is not a database backup."
  );
  return lines.flatMap(wrapLine);
}

export async function generateGymStatement(
  client: SupabaseClient,
  gym: GymForStatement,
  range: StatementRange,
  reportType: "weekly" | "custom",
  generatedBy: string | null
): Promise<{ id: string; period_start: string; period_end: string; report_type: "weekly" | "custom"; generated_at: string }> {
  const normalizedGym = {
    ...gym,
    time_zone: normalizeStatementTimeZone(gym.time_zone),
  };
  const start = localMidnightAsUtc(range.from, normalizedGym.time_zone);
  const end = localMidnightAsUtc(dateOffset(range.to, 1), normalizedGym.time_zone);

  const [attendance, payments, allMembers] = await Promise.all([
    fetchAllPages<AttendanceStatementRow>(async (from, to) => {
      const { data, error } = await client
        .from("attendance")
        .select("check_in_date, checked_in_at, checked_out_at, notes, member:members(full_name)")
        .eq("gym_id", gym.id)
        .gte("checked_in_at", start)
        .lt("checked_in_at", end)
        .order("checked_in_at", { ascending: true })
        .range(from, to);
      return { data: data as AttendanceStatementRow[] | null, error };
    }),
    fetchAllPages<PaymentStatementRow>(async (from, to) => {
      const { data, error } = await client
        .from("payments")
        .select("payment_date, amount, currency, payment_method, payment_status, reference_note, member:members(full_name)")
        .eq("gym_id", gym.id)
        .gte("payment_date", range.from)
        .lte("payment_date", range.to)
        .order("payment_date", { ascending: true })
        .range(from, to);
      return { data: data as PaymentStatementRow[] | null, error };
    }),
    fetchAllPages<MembershipStatementRow>(async (from, to) => {
      const { data, error } = await client
        .from("members")
        .select("full_name, email, status, joining_date, expiry_date, created_at, updated_at, membership_plan:membership_plans(name)")
        .eq("gym_id", gym.id)
        .order("created_at", { ascending: true })
        .range(from, to);
      return { data: data as MembershipStatementRow[] | null, error };
    }),
  ]);

  const memberships = allMembers.filter((member) => {
    const joiningDateInRange =
      member.joining_date >= range.from && member.joining_date <= range.to;
    const expiryDateInRange =
      member.expiry_date !== null &&
      member.expiry_date >= range.from &&
      member.expiry_date <= range.to;
    const createdAt = getLocalDate(new Date(member.created_at), normalizedGym.time_zone);
    const updatedAt = getLocalDate(new Date(member.updated_at), normalizedGym.time_zone);
    return (
      joiningDateInRange ||
      expiryDateInRange ||
      (createdAt >= range.from && createdAt <= range.to) ||
      (updatedAt >= range.from && updatedAt <= range.to)
    );
  });

  const pdf = buildStatementPdf(statementLines({ gym: normalizedGym, range, attendance, payments, memberships }));
  const statementId = crypto.randomUUID();
  const storagePath = `${gym.id}/${statementId}.pdf`;
  const { error: uploadError } = await client.storage
    .from("gym-statements")
    .upload(storagePath, pdf, { contentType: "application/pdf", upsert: false });

  if (uploadError) {
    throw new Error(`Could not store the generated PDF: ${uploadError.message}`);
  }

  const { data, error: insertError } = await client
    .from("gym_statements")
    .insert({
      id: statementId,
      gym_id: gym.id,
      period_start: range.from,
      period_end: range.to,
      report_type: reportType,
      storage_path: storagePath,
      generated_by: generatedBy,
    })
    .select("id, period_start, period_end, report_type, generated_at")
    .single();

  if (insertError || !data) {
    const { error: cleanupError } = await client.storage
      .from("gym-statements")
      .remove([storagePath]);
    if (cleanupError) {
      throw new Error(
        `Could not save statement metadata (${insertError?.message ?? "No metadata returned"}); orphaned PDF cleanup also failed: ${cleanupError.message}`
      );
    }
    throw new Error(insertError?.message ?? "Could not save statement metadata.");
  }

  return data;
}
