"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Dumbbell, Loader2 } from "lucide-react";
import { markWorkoutCompletedAction } from "@/lib/actions/workout-actions";
import {
  getLocalIsoDate,
  getLocalWorkoutWeekday,
  normalizeWorkoutSchedule,
  WORKOUT_WEEKDAYS,
} from "@/lib/utils";
import type {
  WorkoutAssignment,
  WorkoutCompletion,
  WorkoutWeekday,
} from "@/types/database";

function getLocalWorkoutSnapshot(): string {
  return [
    getLocalIsoDate(),
    getLocalWorkoutWeekday(),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  ].join("|");
}

function subscribeToLocalClock(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

function getServerWorkoutSnapshot(): string {
  return "";
}

interface TodayWorkoutSectionProps {
  gymSlug: string;
  brandSecondaryColor: string;
  brandAccentColor: string;
  assignments: WorkoutAssignment[];
  completions: WorkoutCompletion[];
  compact?: boolean;
}

export function TodayWorkoutSection({
  gymSlug,
  brandSecondaryColor,
  brandAccentColor,
  assignments,
  completions,
  compact = false,
}: TodayWorkoutSectionProps) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const localSnapshot = useSyncExternalStore(
    subscribeToLocalClock,
    getLocalWorkoutSnapshot,
    getServerWorkoutSnapshot
  );
  const [localDate = "", weekdayValue = "", timeZone = ""] =
    localSnapshot.split("|");
  const localWeekday =
    WORKOUT_WEEKDAYS.find((day) => day === weekdayValue) ?? null;

  const complete = async (
    assignmentId: string,
    weekday: WorkoutWeekday,
    exerciseIndex?: number,
    completeWorkout = false
  ) => {
    if (!localDate || !timeZone) return;
    const key = `${assignmentId}:${exerciseIndex ?? "workout"}`;
    setBusyKey(key);
    setError("");

    const result = await markWorkoutCompletedAction(gymSlug, {
      workout_assignment_id: assignmentId,
      completed_date: localDate,
      weekday,
      time_zone: timeZone,
      ...(exerciseIndex === undefined ? {} : { exercise_index: exerciseIndex }),
      complete_workout: completeWorkout,
    });

    setBusyKey(null);
    if (!result.ok) {
      setError(result.error ?? "Could not save workout completion.");
      return;
    }

    router.refresh();
  };

  const todaysAssignments =
    localDate && localWeekday
      ? assignments.filter(
          (assignment) =>
            assignment.status === "active" &&
            assignment.start_date <= localDate &&
            (!assignment.end_date || assignment.end_date >= localDate) &&
            assignment.workout_plan
        )
      : [];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">Today&apos;s Workout</h2>
        <p className="text-xs text-slate-500">
          Only the workout assigned for your local weekday is shown here.
        </p>
      </div>

      {error ? (
        <p role="alert" className="border-b border-rose-100 bg-rose-50 px-5 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {!localWeekday ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">Loading today&apos;s workout…</p>
      ) : todaysAssignments.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <Dumbbell className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-700">No workout assigned for {localWeekday}</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {todaysAssignments.map((assignment) => {
            const plan = assignment.workout_plan!;
            const day = normalizeWorkoutSchedule(plan.schedule).find(
              (item) => item.day === localWeekday
            )!;
            const completion = completions.find(
              (item) =>
                item.workout_assignment_id === assignment.id &&
                item.completed_date === localDate &&
                item.weekday === localWeekday
            );
            const completedIndices = new Set(
              completion?.completed_exercise_indices ?? []
            );
            const workoutDone = completion?.is_workout_completed ?? false;
            const titleId = `today-workout-${assignment.id}`;

            return (
              <article key={assignment.id} className={compact ? "p-4" : "p-5"}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 id={titleId} className="font-semibold text-slate-900">
                      {plan.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {day.focus}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={workoutDone || busyKey !== null}
                    onClick={() =>
                      complete(assignment.id, localWeekday, undefined, true)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    style={{
                      backgroundColor: workoutDone
                        ? brandAccentColor
                        : brandSecondaryColor,
                    }}
                    aria-labelledby={titleId}
                  >
                    {busyKey === `${assignment.id}:workout` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {workoutDone ? "Workout completed" : "Complete workout"}
                  </button>
                </div>

                {day.exercises.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                    Rest day
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {day.exercises.map((exercise, index) => {
                      const done = workoutDone || completedIndices.has(index);
                      const key = `${assignment.id}:${index}`;
                      return (
                        <li key={`${exercise.name}-${index}`} className="flex items-start gap-3 px-3 py-3">
                          <input
                            type="checkbox"
                            checked={done}
                            disabled={done || busyKey !== null}
                            onChange={() =>
                              complete(assignment.id, localWeekday, index)
                            }
                            aria-label={`Mark ${exercise.name} completed`}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300"
                          />
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm font-medium ${done ? "text-slate-400 line-through" : "text-slate-900"}`}>
                              {exercise.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {exercise.sets} sets · {exercise.reps} reps
                              {exercise.rest ? ` · Rest ${exercise.rest}` : ""}
                            </p>
                            {exercise.notes ? (
                              <p className="mt-1 text-xs text-slate-500">{exercise.notes}</p>
                            ) : null}
                          </div>
                          {busyKey === key ? (
                            <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
