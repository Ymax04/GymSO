import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Dumbbell,
  Ticket,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireMemberPortalContext } from "@/lib/auth";
import {
  formatDate,
  formatDateTime,
  getDaysRemaining,
  getMemberEffectiveStatus,
} from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import type {
  AttendanceRecord,
  WorkoutAssignment,
  WorkoutLog,
} from "@/types/database";

export default async function MemberPortalOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { gym, member } = await requireMemberPortalContext(slug);
  const supabase = await createClient();

  const [assignmentsRes, logsRes, attendanceRes] = await Promise.all([
    supabase
      .from("workout_assignments")
      .select("*, workout_plan:workout_plans(*)")
      .eq("gym_id", gym.id)
      .eq("member_id", member.id)
      .eq("status", "active")
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_logs")
      .select("*, workout_plan:workout_plans(id, title)")
      .eq("gym_id", gym.id)
      .eq("member_id", member.id)
      .order("completed_at", { ascending: false })
      .limit(5),
    supabase
      .from("attendance")
      .select("*")
      .eq("gym_id", gym.id)
      .eq("member_id", member.id)
      .order("checked_in_at", { ascending: false })
      .limit(5),
  ]);

  const assignments = (assignmentsRes.data ?? []) as WorkoutAssignment[];
  const recentLogs = (logsRes.data ?? []) as WorkoutLog[];
  const recentAttendance = (attendanceRes.data ?? []) as AttendanceRecord[];

  const effStatus = getMemberEffectiveStatus(member);
  const daysRemaining = getDaysRemaining(member.expiry_date);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Welcome back, {member.full_name}
        </h1>
        <p className="text-sm text-slate-500">
          Your personal membership, workouts, and check-ins at {gym.name}.
        </p>
      </div>

      {/* Membership Validity Banner */}
      <div
        className="rounded-2xl p-6 text-white shadow-sm"
        style={{ backgroundColor: gym.primary_color }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
              <Ticket className="h-4 w-4" />
              Current Membership
            </div>
            <h2 className="mt-1 text-2xl font-bold">
              {member.membership_plan?.name ?? "Standard Member"}
            </h2>
            <p className="mt-1 text-sm opacity-85">
              Joined {formatDate(member.joining_date)} ·{" "}
              {member.expiry_date
                ? `Valid until ${formatDate(member.expiry_date)}`
                : "No expiry set"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={effStatus} />
            <StatusBadge value={member.payment_status} />
            {daysRemaining !== null && daysRemaining >= 0 && member.status === "active" ? (
              <span
                className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: gym.accent_color }}
              >
                {daysRemaining} day{daysRemaining === 1 ? "" : "s"} left
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Quick KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Assigned Workouts</span>
            <Dumbbell className="h-5 w-5 text-slate-700" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {assignments.length}
          </p>
          <Link
            href={`/g/${gym.slug}/portal/workouts`}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            style={{ color: gym.secondary_color }}
          >
            Open workout timetable <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Completed Sessions</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {recentLogs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Recent logged workouts</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Recent Check-ins</span>
            <CalendarCheck className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {recentAttendance.length}
          </p>
          <Link
            href={`/g/${gym.slug}/portal/attendance`}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            style={{ color: gym.secondary_color }}
          >
            View attendance history <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Recent Workout Completions & Check-ins */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Workout History
            </h2>
            <Link
              href={`/g/${gym.slug}/portal/workouts`}
              className="text-xs font-semibold hover:underline"
              style={{ color: gym.secondary_color }}
            >
              View timetable
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentLogs.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                No workouts marked completed yet.
              </p>
            ) : (
              recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between px-5 py-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {log.workout_plan?.title ?? "Workout"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {log.day_label} · {formatDateTime(log.completed_at)}
                    </p>
                  </div>
                  <StatusBadge value="completed" />
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Gym Check-ins
            </h2>
            <Link
              href={`/g/${gym.slug}/portal/attendance`}
              className="text-xs font-semibold hover:underline"
              style={{ color: gym.secondary_color }}
            >
              Full history
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentAttendance.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                No check-ins recorded yet.
              </p>
            ) : (
              recentAttendance.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between px-5 py-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {formatDate(row.check_in_date)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(row.checked_in_at)}
                    </p>
                  </div>
                  <StatusBadge value="active" label="Checked In" />
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
