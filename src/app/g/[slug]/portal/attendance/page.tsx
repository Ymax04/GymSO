import { CalendarCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireMemberPortalContext } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Attendance History
        </h1>
        <p className="text-sm text-slate-500">
          Your recorded gym check-ins at {gym.name}.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {records.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <CalendarCheck className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No check-ins recorded yet
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Checked In At</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {formatDate(row.check_in_date)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatDateTime(row.checked_in_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value="active" label="Checked In" />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {row.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
