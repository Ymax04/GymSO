import { createClient } from "@/lib/supabase/server";
import { requireMemberPortalContext } from "@/lib/auth";
import { MemberAttendancePanel } from "@/components/portal/member-attendance-panel";
import type { AttendanceRecord } from "@/types/database";

export default async function MemberAttendancePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { gym, member } = await requireMemberPortalContext(slug);
  const supabase = await createClient();

  const { data } = await supabase
    .from("attendance")
    .select("*")
    .eq("gym_id", gym.id)
    .eq("member_id", member.id)
    .order("checked_in_at", { ascending: false })
    .limit(100);

  const records = (data ?? []) as AttendanceRecord[];
  const activeVisit = records.find((record) => !record.checked_out_at) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Gym Attendance
        </h1>
        <p className="text-sm text-slate-500">
          Check in when you arrive and keep track of your visits to {gym.name}.
        </p>
      </div>
      <MemberAttendancePanel
        gymSlug={gym.slug}
        brandSecondaryColor={gym.secondary_color}
        activeVisit={activeVisit}
        records={records}
      />
    </div>
  );
}
