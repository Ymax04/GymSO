"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Edit2,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  assignWorkoutPlanAction,
  createWorkoutPlanAction,
  deleteWorkoutPlanAction,
  updateAssignmentStatusAction,
  updateWorkoutPlanAction,
} from "@/lib/actions/workout-actions";
import { formatDate, formatDateTime, getTodayIsoDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type {
  Member,
  WorkoutAssignment,
  WorkoutDifficulty,
  WorkoutExercise,
  WorkoutLog,
  WorkoutPlan,
  WorkoutScheduleDay,
} from "@/types/database";

interface WorkoutsManagerProps {
  brandSecondaryColor: string;
  plans: WorkoutPlan[];
  assignments: WorkoutAssignment[];
  logs: WorkoutLog[];
  members: Member[];
}

const emptyExercise = (): WorkoutExercise => ({
  name: "",
  sets: "3",
  reps: "10-12",
  rest: "60s",
  notes: "",
});

const emptyDay = (index: number): WorkoutScheduleDay => ({
  day: `Day ${index + 1}`,
  focus: "Full Body",
  exercises: [emptyExercise()],
});

export function WorkoutsManager({
  brandSecondaryColor,
  plans,
  assignments,
  logs,
  members,
}: WorkoutsManagerProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"plans" | "assignments" | "logs">("plans");

  // Plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<WorkoutDifficulty>("intermediate");
  const [schedule, setSchedule] = useState<WorkoutScheduleDay[]>([emptyDay(0)]);
  const [isActive, setIsActive] = useState(true);
  const [planError, setPlanError] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  // Assign modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignMemberId, setAssignMemberId] = useState("");
  const [assignPlanId, setAssignPlanId] = useState("");
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [endDate, setEndDate] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [assignError, setAssignError] = useState("");
  const [savingAssign, setSavingAssign] = useState(false);

  const openCreatePlan = () => {
    setEditingPlan(null);
    setTitle("");
    setDescription("");
    setDifficulty("intermediate");
    setSchedule([
      {
        day: "Monday",
        focus: "Upper Body",
        exercises: [{ name: "Push-ups / Bench Press", sets: "3", reps: "10", rest: "60s", notes: "" }],
      },
    ]);
    setIsActive(true);
    setPlanError("");
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: WorkoutPlan) => {
    setEditingPlan(plan);
    setTitle(plan.title);
    setDescription(plan.description ?? "");
    setDifficulty(plan.difficulty);
    setSchedule(
      Array.isArray(plan.schedule) && plan.schedule.length > 0
        ? plan.schedule
        : [emptyDay(0)]
    );
    setIsActive(plan.is_active);
    setPlanError("");
    setPlanModalOpen(true);
  };

  const updateDayField = (
    dayIdx: number,
    field: "day" | "focus",
    value: string
  ) => {
    setSchedule((prev) =>
      prev.map((d, idx) => (idx === dayIdx ? { ...d, [field]: value } : d))
    );
  };

  const updateExerciseField = (
    dayIdx: number,
    exIdx: number,
    field: keyof WorkoutExercise,
    value: string
  ) => {
    setSchedule((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx
          ? {
              ...d,
              exercises: d.exercises.map((ex, j) =>
                j === exIdx ? { ...ex, [field]: value } : ex
              ),
            }
          : d
      )
    );
  };

  const addExercise = (dayIdx: number) => {
    setSchedule((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx ? { ...d, exercises: [...d.exercises, emptyExercise()] } : d
      )
    );
  };

  const removeExercise = (dayIdx: number, exIdx: number) => {
    setSchedule((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx
          ? {
              ...d,
              exercises:
                d.exercises.length > 1
                  ? d.exercises.filter((_, j) => j !== exIdx)
                  : d.exercises,
            }
          : d
      )
    );
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanError("");
    setSavingPlan(true);

    const payload = {
      title,
      description,
      difficulty,
      schedule,
      is_active: isActive,
    };

    const res = editingPlan
      ? await updateWorkoutPlanAction(editingPlan.id, payload)
      : await createWorkoutPlanAction(payload);

    setSavingPlan(false);
    if (!res.ok) {
      setPlanError(res.error ?? "Could not save workout plan.");
      return;
    }
    setPlanModalOpen(false);
    router.refresh();
  };

  const handleDeletePlan = async (planId: string) => {
    if (!confirm("Delete this workout plan? Existing assignments using it will be removed.")) {
      return;
    }
    await deleteWorkoutPlanAction(planId);
    router.refresh();
  };

  const openAssignModal = (presetPlanId?: string) => {
    setAssignMemberId(members[0]?.id ?? "");
    setAssignPlanId(presetPlanId ?? plans[0]?.id ?? "");
    setStartDate(getTodayIsoDate());
    setEndDate("");
    setAssignNotes("");
    setAssignError("");
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError("");
    setSavingAssign(true);
    const res = await assignWorkoutPlanAction({
      member_id: assignMemberId,
      workout_plan_id: assignPlanId,
      start_date: startDate,
      end_date: endDate,
      notes: assignNotes,
    });
    setSavingAssign(false);

    if (!res.ok) {
      setAssignError(res.error ?? "Could not assign workout plan.");
      return;
    }
    setAssignModalOpen(false);
    setTab("assignments");
    router.refresh();
  };

  const handleAssignmentStatus = async (
    id: string,
    nextStatus: "active" | "completed" | "archived"
  ) => {
    await updateAssignmentStatusAction(id, nextStatus);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workout Management
          </h1>
          <p className="text-sm text-slate-500">
            Create structured workout timetables, assign them to members, and track completions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openAssignModal()}
            disabled={plans.length === 0 || members.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            Assign to Member
          </button>
          <button
            type="button"
            onClick={openCreatePlan}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90"
            style={{ backgroundColor: brandSecondaryColor }}
          >
            <Plus className="h-4 w-4" />
            Create Workout Plan
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2">
        {(
          [
            { key: "plans", label: `Workout Plans (${plans.length})` },
            { key: "assignments", label: `Member Assignments (${assignments.length})` },
            { key: "logs", label: `Completion History (${logs.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === item.key
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab: Workout Plans */}
      {tab === "plans" ? (
        plans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Dumbbell className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No workout plans created yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first workout schedule to assign it to gym members.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{plan.title}</h2>
                      <div className="mt-1 flex items-center gap-2">
                        <StatusBadge value={plan.difficulty} />
                        <StatusBadge value={plan.is_active ? "active" : "inactive"} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditPlan(plan)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        title="Edit plan"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(plan.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete plan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {plan.description ? (
                    <p className="mt-3 text-sm text-slate-600">{plan.description}</p>
                  ) : null}

                  <div className="mt-4 space-y-2">
                    {(plan.schedule ?? []).map((day, idx) => (
                      <div
                        key={`${day.day}-${idx}`}
                        className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                          <span>{day.day}</span>
                          <span className="text-slate-500">{day.focus}</span>
                        </div>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                          {day.exercises.map((ex, j) => (
                            <li key={`${ex.name}-${j}`}>
                              • <strong>{ex.name}</strong> — {ex.sets} × {ex.reps}
                              {ex.rest ? ` (Rest ${ex.rest})` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 text-right">
                  <button
                    type="button"
                    disabled={members.length === 0}
                    onClick={() => openAssignModal(plan.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign Plan
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {/* Tab: Member Assignments */}
      {tab === "assignments" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {assignments.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              No workout plans assigned to members yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Workout Plan</th>
                    <th className="px-5 py-3">Dates</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {a.member?.full_name ?? "Member"}
                        </p>
                        <p className="text-xs text-slate-500">{a.member?.email}</p>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        {a.workout_plan?.title ?? "Plan"}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        Start: {formatDate(a.start_date)}
                        {a.end_date ? ` · End: ${formatDate(a.end_date)}` : ""}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <StatusBadge value={a.status} />
                          <select
                            aria-label="Update assignment status"
                            value={a.status}
                            onChange={(e) =>
                              handleAssignmentStatus(
                                a.id,
                                e.target.value as "active" | "completed" | "archived"
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="active">Active</option>
                            <option value="completed">Completed</option>
                            <option value="archived">Archived</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {a.notes || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* Tab: Completion Logs */}
      {tab === "logs" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {logs.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              No member workout completions logged yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Plan</th>
                    <th className="px-5 py-3">Session / Day</th>
                    <th className="px-5 py-3">Completed At</th>
                    <th className="px-5 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {log.member?.full_name ?? "Member"}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {log.workout_plan?.title ?? "Workout"}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value="completed" label={log.day_label} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(log.completed_at)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {log.notes || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* Create/Edit Workout Plan Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlan ? "Edit Workout Plan" : "Create Workout Plan"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          {planError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {planError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">Plan Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="4-Day Strength Split"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as WorkoutDifficulty)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Hypertrophy and progressive overload program"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">
                Weekly Timetable
              </span>
              <button
                type="button"
                onClick={() => setSchedule((prev) => [...prev, emptyDay(prev.length)])}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Day
              </button>
            </div>

            {schedule.map((day, dayIdx) => (
              <div
                key={dayIdx}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    required
                    value={day.day}
                    onChange={(e) => updateDayField(dayIdx, "day", e.target.value)}
                    placeholder="Monday"
                    className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-blue-600"
                  />
                  <input
                    type="text"
                    required
                    value={day.focus}
                    onChange={(e) => updateDayField(dayIdx, "focus", e.target.value)}
                    placeholder="Push / Chest & Triceps"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                  />
                  {schedule.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSchedule((prev) => prev.filter((_, i) => i !== dayIdx))
                      }
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove day"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>

                <div className="space-y-2">
                  {day.exercises.map((ex, exIdx) => (
                    <div
                      key={exIdx}
                      className="grid gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        required
                        value={ex.name}
                        onChange={(e) =>
                          updateExerciseField(dayIdx, exIdx, "name", e.target.value)
                        }
                        placeholder="Exercise name"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-blue-600 sm:col-span-5"
                      />
                      <input
                        type="text"
                        required
                        value={ex.sets}
                        onChange={(e) =>
                          updateExerciseField(dayIdx, exIdx, "sets", e.target.value)
                        }
                        placeholder="Sets"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-blue-600 sm:col-span-2"
                      />
                      <input
                        type="text"
                        required
                        value={ex.reps}
                        onChange={(e) =>
                          updateExerciseField(dayIdx, exIdx, "reps", e.target.value)
                        }
                        placeholder="Reps"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-blue-600 sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={ex.rest ?? ""}
                        onChange={(e) =>
                          updateExerciseField(dayIdx, exIdx, "rest", e.target.value)
                        }
                        placeholder="Rest"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-blue-600 sm:col-span-2"
                      />
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => removeExercise(dayIdx, exIdx)}
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                          title="Remove exercise"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addExercise(dayIdx)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    + Add Exercise
                  </button>
                </div>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Plan is active
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPlan}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPlan ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingPlan ? "Save Changes" : "Create Workout Plan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Workout Plan Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Workout Plan to Member"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {assignError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {assignError}
            </div>
          ) : null}

          <div>
            <label className="block text-sm font-medium text-slate-700">Member</label>
            <select
              required
              value={assignMemberId}
              onChange={(e) => setAssignMemberId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="">Select member...</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({m.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Workout Plan
            </label>
            <select
              required
              value={assignPlanId}
              onChange={(e) => setAssignPlanId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="">Select plan...</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.difficulty})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                End Date (optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Trainer Notes (optional)
            </label>
            <textarea
              rows={2}
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              placeholder="Focus on form during week 1"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssignModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingAssign}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingAssign ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Assign Workout
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
