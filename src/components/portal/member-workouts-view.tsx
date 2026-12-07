"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Dumbbell, Loader2 } from "lucide-react";
import { markWorkoutCompletedAction } from "@/lib/actions/workout-actions";
import { formatDate, formatDateTime, getTodayIsoDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import type { WorkoutAssignment, WorkoutLog } from "@/types/database";

function getRestSeconds(rest: string | undefined): number | null {
  if (!rest) return null;
  const match = rest.match(/(\d+)\s*(m|min|minutes?|s|sec|seconds?)?/i);
  if (!match) return null;
  const value = Number(match[1]);
  return /^m/i.test(match[2] ?? "") ? value * 60 : value;
}

function RestTimer({ rest }: { rest: string | undefined }) {
  const initialSeconds = getRestSeconds(rest);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running || secondsLeft === null) return;
    if (secondsLeft === 0) return;
    const timer = window.setTimeout(
      () => setSecondsLeft((remaining) => Math.max((remaining ?? 1) - 1, 0)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [running, secondsLeft]);

  if (initialSeconds === null) return <span>{rest || "—"}</span>;
  const display = `${Math.floor((secondsLeft ?? initialSeconds) / 60)
    .toString()
    .padStart(2, "0")}:${((secondsLeft ?? initialSeconds) % 60)
    .toString()
    .padStart(2, "0")}`;

  return (
    <button
      type="button"
      onClick={() => {
        if (secondsLeft === 0) {
          setSecondsLeft(initialSeconds);
          setRunning(true);
        } else if (running) {
          setRunning(false);
        } else {
          setRunning(true);
        }
      }}
      className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
    >
      {secondsLeft === 0 ? "Rest complete · Restart" : running ? `Stop ${display}` : `${rest} · Start`}
    </button>
  );
}

interface MemberWorkoutsViewProps {
  gymSlug: string;
  brandSecondaryColor: string;
  brandAccentColor: string;
  assignments: WorkoutAssignment[];
  logs: WorkoutLog[];
}

export function MemberWorkoutsView({
  gymSlug,
  brandSecondaryColor,
  brandAccentColor,
  assignments,
  logs,
}: MemberWorkoutsViewProps) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notesByKey, setNotesByKey] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const today = getTodayIsoDate();

  const isCompletedToday = (assignmentId: string, dayLabel: string) =>
    logs.some(
      (l) =>
        l.workout_assignment_id === assignmentId &&
        l.day_label === dayLabel &&
        l.completed_date === today
    );

  const handleMarkCompleted = async (assignmentId: string, dayLabel: string) => {
    const key = `${assignmentId}:${dayLabel}`;
    setBusyKey(key);
    setFeedback("");
    setError("");

    const res = await markWorkoutCompletedAction(gymSlug, {
      workout_assignment_id: assignmentId,
      day_label: dayLabel,
      completed_date: today,
      notes: notesByKey[key] ?? "",
    });

    setBusyKey(null);
    if (!res.ok) {
      setError(res.error ?? "Failed to mark workout completed.");
      return;
    }

    setNotesByKey((prev) => ({ ...prev, [key]: "" }));
    setFeedback(`Marked "${dayLabel}" as completed!`);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Assigned Workout Timetable
        </h1>
        <p className="text-sm text-slate-500">
          Follow your assigned training schedule and mark completed sessions.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {feedback ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      ) : null}

      {assignments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Dumbbell className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            No workout plans assigned yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ask your trainer or gym owner to assign a workout schedule to your profile.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {assignments.map((assignment) => {
            const plan = assignment.workout_plan;
            if (!plan) return null;

            return (
              <div
                key={assignment.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                <div className="border-b border-slate-100 px-6 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">
                          {plan.title}
                        </h2>
                        <StatusBadge value={plan.difficulty} />
                        <StatusBadge value={assignment.status} />
                      </div>
                      {plan.description ? (
                        <p className="mt-1 text-sm text-slate-600">{plan.description}</p>
                      ) : null}
                      <p className="mt-2 text-xs text-slate-500">
                        Start: {formatDate(assignment.start_date)}
                        {assignment.end_date
                          ? ` · End: ${formatDate(assignment.end_date)}`
                          : ""}
                        {assignment.notes ? ` · Note: ${assignment.notes}` : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {(plan.schedule ?? []).map((day, idx) => {
                    const key = `${assignment.id}:${day.day}`;
                    const doneToday = isCompletedToday(assignment.id, day.day);
                    const isBusy = busyKey === key;

                    return (
                      <div key={`${day.day}-${idx}`} className="p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {day.day}{" "}
                              <span className="font-normal text-slate-500">
                                — {day.focus}
                              </span>
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={notesByKey[key] ?? ""}
                              onChange={(e) =>
                                setNotesByKey((prev) => ({
                                  ...prev,
                                  [key]: e.target.value,
                                }))
                              }
                              placeholder="Session note (optional)"
                              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-slate-900"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMarkCompleted(assignment.id, day.day)}
                              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
                              style={{
                                backgroundColor: doneToday
                                  ? brandAccentColor
                                  : brandSecondaryColor,
                              }}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              {doneToday ? "Completed Today (Log Again)" : "Mark Completed"}
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500">
                              <tr>
                                <th className="px-4 py-2.5 font-semibold">Exercise</th>
                                <th className="px-4 py-2.5 font-semibold">Sets</th>
                                <th className="px-4 py-2.5 font-semibold">Reps</th>
                                <th className="px-4 py-2.5 font-semibold">Rest</th>
                                <th className="px-4 py-2.5 font-semibold">Instructions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {day.exercises.map((ex, j) => (
                                <tr key={`${ex.name}-${j}`}>
                                  <td className="px-4 py-2.5 font-medium text-slate-900">
                                    {ex.name}
                                  </td>
                                  <td className="px-4 py-2.5 text-slate-600">{ex.sets}</td>
                                  <td className="px-4 py-2.5 text-slate-600">{ex.reps}</td>
                                  <td className="px-4 py-2.5 text-slate-500">
                                    <RestTimer rest={ex.rest} />
                                  </td>
                                  <td className="px-4 py-2.5 text-slate-500">
                                    {ex.notes || "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Workout History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Workout History</h2>
          <p className="text-xs text-slate-500">All sessions you have completed</p>
        </div>

        {logs.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            No workout sessions logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Workout Plan</th>
                  <th className="px-5 py-3">Session / Day</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Notes</th>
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
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {log.notes || "—"}
                    </td>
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
