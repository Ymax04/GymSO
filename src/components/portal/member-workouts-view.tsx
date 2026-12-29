"use client";

import { TodayWorkoutSection } from "@/components/portal/today-workout-section";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import type {
  WorkoutAssignment,
  WorkoutCompletion,
  WorkoutLog,
} from "@/types/database";

interface MemberWorkoutsViewProps {
  gymSlug: string;
  brandSecondaryColor: string;
  brandAccentColor: string;
  assignments: WorkoutAssignment[];
  completions: WorkoutCompletion[];
  logs: WorkoutLog[];
}

export function MemberWorkoutsView({
  gymSlug,
  brandSecondaryColor,
  brandAccentColor,
  assignments,
  completions,
  logs,
}: MemberWorkoutsViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Workout Timetable
        </h1>
        <p className="text-sm text-slate-500">
          Complete individual exercises or today&apos;s full workout. Completion is saved to your account.
        </p>
      </div>

      <TodayWorkoutSection
        gymSlug={gymSlug}
        brandSecondaryColor={brandSecondaryColor}
        brandAccentColor={brandAccentColor}
        assignments={assignments}
        completions={completions}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Workout History</h2>
          <p className="text-xs text-slate-500">Previously recorded training sessions</p>
        </div>

        {logs.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            No completed workouts recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Workout Plan</th>
                  <th className="px-5 py-3">Session / Day</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {log.workout_plan?.title ?? "Workout"}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value="completed" label={log.day_label} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {formatDateTime(log.completed_at)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">Completed</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
