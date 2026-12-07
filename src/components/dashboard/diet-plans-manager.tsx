"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Loader2, Plus, Salad } from "lucide-react";
import { assignDietPlanAction, createDietPlanAction } from "@/lib/actions/workout-actions";
import { getTodayIsoDate } from "@/lib/utils";
import type { DietAssignment, DietPlan, DietPlanEntry } from "@/types/database";

interface DietPlansManagerProps {
  brandSecondaryColor: string;
  members: Array<{ id: string; full_name: string }>;
  plans: DietPlan[];
  assignments: DietAssignment[];
}

const emptyMeal = (): DietPlanEntry => ({ meal: "", time: "", foods: "", notes: "" });

export function DietPlansManager({
  brandSecondaryColor,
  members,
  plans,
  assignments,
}: DietPlansManagerProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [meals, setMeals] = useState<DietPlanEntry[]>([emptyMeal()]);
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [memberId, setMemberId] = useState(members[0]?.id ?? "");
  const [planId, setPlanId] = useState(plans.find((plan) => plan.is_active)?.id ?? "");
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [assignError, setAssignError] = useState("");
  const [assigning, setAssigning] = useState(false);

  const updateMeal = (index: number, field: keyof DietPlanEntry, value: string) => {
    setMeals((previous) =>
      previous.map((meal, mealIndex) =>
        mealIndex === index ? { ...meal, [field]: value } : meal
      )
    );
  };

  const createPlan = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError("");
    setCreating(true);
    const result = await createDietPlanAction({
      title,
      description,
      chart: meals,
      is_active: true,
    });
    setCreating(false);
    if (!result.ok || !result.data) {
      setCreateError(result.error ?? "Could not save this diet plan.");
      return;
    }
    setPlanId(result.data.id);
    setTitle("");
    setDescription("");
    setMeals([emptyMeal()]);
    router.refresh();
  };

  const assignPlan = async (event: React.FormEvent) => {
    event.preventDefault();
    setAssignError("");
    setAssigning(true);
    const result = await assignDietPlanAction({
      member_id: memberId,
      diet_plan_id: planId,
      start_date: startDate,
    });
    setAssigning(false);
    if (!result.ok) {
      setAssignError(result.error ?? "Could not assign this diet plan.");
      return;
    }
    router.refresh();
  };

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Diet Plans
        </h2>
        <p className="text-sm text-slate-500">
          Create meal charts and assign them manually. No diet is generated or assigned automatically.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <form onSubmit={createPlan} className="space-y-4 rounded-xl border border-slate-100 p-4">
          <div className="flex items-center gap-2">
            <Salad className="h-4 w-4 text-emerald-600" />
            <h3 className="font-semibold text-slate-900">Create a meal chart</h3>
          </div>
          {createError ? <p role="alert" className="text-sm text-rose-700">{createError}</p> : null}
          <input
            required
            minLength={2}
            maxLength={100}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Plan name"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Optional notes or goals"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
          />
          <div className="space-y-3">
            {meals.map((meal, index) => (
              <div key={index} className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
                <input
                  required
                  value={meal.meal}
                  onChange={(event) => updateMeal(index, "meal", event.target.value)}
                  placeholder="Meal (e.g. Breakfast)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={meal.time ?? ""}
                  onChange={(event) => updateMeal(index, "time", event.target.value)}
                  placeholder="Time (optional)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <textarea
                  required
                  rows={2}
                  value={meal.foods}
                  onChange={(event) => updateMeal(index, "foods", event.target.value)}
                  placeholder="Foods / portions"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  value={meal.notes ?? ""}
                  onChange={(event) => updateMeal(index, "notes", event.target.value)}
                  placeholder="Meal notes (optional)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                />
                {meals.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setMeals((previous) => previous.filter((_, i) => i !== index))}
                    className="justify-self-start text-xs font-medium text-rose-600"
                  >
                    Remove meal
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMeals((previous) => [...previous, emptyMeal()])}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add meal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: brandSecondaryColor }}
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardList className="h-4 w-4" />}
              Save diet plan
            </button>
          </div>
        </form>

        <div className="space-y-4 rounded-xl border border-slate-100 p-4">
          <form onSubmit={assignPlan} className="space-y-3">
            <h3 className="font-semibold text-slate-900">Assign a plan</h3>
            {assignError ? <p role="alert" className="text-sm text-rose-700">{assignError}</p> : null}
            <select
              required
              value={memberId}
              onChange={(event) => setMemberId(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {members.length === 0 ? <option value="">No active members</option> : null}
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.full_name}</option>
              ))}
            </select>
            <select
              required
              value={planId}
              onChange={(event) => setPlanId(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {plans.filter((plan) => plan.is_active).length === 0 ? (
                <option value="">Create an active diet plan first</option>
              ) : null}
              {plans.filter((plan) => plan.is_active).map((plan) => (
                <option key={plan.id} value={plan.id}>{plan.title}</option>
              ))}
            </select>
            <input
              required
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={assigning || !members.length || !plans.some((plan) => plan.is_active)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {assigning ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Assign manually
            </button>
          </form>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Current assignments</h3>
            {assignments.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No diet plans assigned yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {assignments.map((assignment) => (
                  <li key={assignment.id} className="flex justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800">
                      {assignment.member?.full_name ?? "Member"} · {assignment.diet_plan?.title ?? "Diet plan"}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{assignment.start_date}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
