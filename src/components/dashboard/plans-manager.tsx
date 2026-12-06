"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Edit2, Loader2, Plus, Power } from "lucide-react";
import {
  createMembershipPlanAction,
  toggleMembershipPlanStatusAction,
  updateMembershipPlanAction,
} from "@/lib/actions/gym-actions";
import { formatCurrency } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type { MembershipPlan } from "@/types/database";

interface PlansManagerProps {
  brandSecondaryColor: string;
  plans: MembershipPlan[];
}

export function PlansManager({ brandSecondaryColor, plans }: PlansManagerProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("49");
  const [currency, setCurrency] = useState("USD");
  const [durationDays, setDurationDays] = useState("30");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const openCreate = () => {
    setEditingPlan(null);
    setName("");
    setDescription("");
    setPrice("49");
    setCurrency("USD");
    setDurationDays("30");
    setIsActive(true);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (plan: MembershipPlan) => {
    setEditingPlan(plan);
    setName(plan.name);
    setDescription(plan.description ?? "");
    setPrice(String(plan.price));
    setCurrency(plan.currency);
    setDurationDays(String(plan.duration_days));
    setIsActive(plan.is_active);
    setError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      name,
      description,
      price,
      currency,
      duration_days: durationDays,
      is_active: isActive,
    };

    const res = editingPlan
      ? await updateMembershipPlanAction(editingPlan.id, payload)
      : await createMembershipPlanAction(payload);

    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Failed to save plan.");
      return;
    }

    setModalOpen(false);
    router.refresh();
  };

  const handleToggle = async (plan: MembershipPlan) => {
    await toggleMembershipPlanStatusAction(plan.id, !plan.is_active);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Membership Plans
          </h1>
          <p className="text-sm text-slate-500">
            Define pricing tiers and durations used to compute member expiry dates.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90"
          style={{ backgroundColor: brandSecondaryColor }}
        >
          <Plus className="h-4 w-4" />
          Create Plan
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-700">No membership plans yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Create plans like Monthly, Quarterly, or Annual to assign to members.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{plan.name}</h2>
                  <StatusBadge value={plan.is_active ? "active" : "inactive"} />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {formatCurrency(plan.price, plan.currency)}
                  <span className="ml-1 text-sm font-normal text-slate-500">
                    / {plan.duration_days} days
                  </span>
                </p>
                {plan.description ? (
                  <p className="mt-3 text-sm text-slate-600">{plan.description}</p>
                ) : null}
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(plan)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleToggle(plan)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Power className="h-3.5 w-3.5" />
                  {plan.is_active ? "Deactivate" : "Activate"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlan ? "Edit Membership Plan" : "Create Membership Plan"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div>
            <label className="block text-sm font-medium text-slate-700">Plan Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Monthly Pro"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700">Price</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Currency</label>
              <input
                type="text"
                maxLength={3}
                required
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                placeholder="USD"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Duration (days)
              </label>
              <input
                type="number"
                min="1"
                max="3650"
                required
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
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
              placeholder="Full gym access + group classes"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Plan is active and available for new members
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingPlan ? "Save Plan" : "Create Plan"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
