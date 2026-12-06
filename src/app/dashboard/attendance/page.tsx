import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import { AttendanceManager } from "@/components/dashboard/attendance-manager";
import type { AttendanceRecord, Member } from "@/types/database";

export default async function AttendancePage() {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const gym = ctx.gym!;
  const supabase = await createClient();

  const [membersRes, recordsRes] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, email, status, expiry_date")
      .eq("gym_id", gym.id)
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance")
      .select("*, member:members(id, full_name, email, status, expiry_date)")
      .eq("gym_id", gym.id)
      .order("checked_in_at", { ascending: false })
      .limit(150),
  ]);

  return (
    <AttendanceManager
      brandSecondaryColor={gym.secondary_color}
      members={(membersRes.data ?? []) as Member[]}
      records={(recordsRes.data ?? []) as AttendanceRecord[]}
    />
  );
}
