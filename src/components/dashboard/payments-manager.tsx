"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Plus } from "lucide-react";
import {
  recordPaymentAction,
  updatePaymentStatusAction,
} from "@/lib/actions/operations-actions";
import { formatCurrency, formatDate, getTodayIsoDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type {
  Member,
  MembershipPlan,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
} from "@/types/database";

interface PaymentsManagerProps {
  brandSecondaryColor: string;
  members: Member[];
  plans: MembershipPlan[];
  payments: PaymentRecord[];
}

export function PaymentsManager({
  brandSecondaryColor,
  members,
  plans,
  payments,
}: PaymentsManagerProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [memberId, setMemberId] = useState("");
  const [planId, setPlanId] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [paymentDate, setPaymentDate] = useState(getTodayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("paid");
  const [referenceNote, setReferenceNote] = useState("");
  const [syncMemberStatus, setSyncMemberStatus] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const filteredPayments = useMemo(() => {
    if (statusFilter === "all") return payments;
    return payments.filter((p) => p.payment_status === statusFilter);
  }, [payments, statusFilter]);

  const totals = useMemo(() => {
    let paid = 0;
    let pending = 0;
    let overdue = 0;
    for (const p of payments) {
      const val = Number(p.amount) || 0;
      if (p.payment_status === "paid") paid += val;
      else if (p.payment_status === "pending") pending += val;
      else if (p.payment_status === "overdue") overdue += val;
    }
    return { paid, pending, overdue, currency: payments[0]?.currency ?? "USD" };
  }, [payments]);

  const handlePlanChange = (nextPlanId: string) => {
    setPlanId(nextPlanId);
    const plan = plans.find((p) => p.id === nextPlanId);
    if (plan) {
      setAmount(String(plan.price));
      setCurrency(plan.currency);
    }
  };

  const handleMemberChange = (nextMemberId: string) => {
    setMemberId(nextMemberId);
    const member = members.find((m) => m.id === nextMemberId);
    if (member?.membership_plan_id) {
      handlePlanChange(member.membership_plan_id);
    }
  };

  const openModal = () => {
    setMemberId(members[0]?.id ?? "");
    const firstMember = members[0];
    const initialPlan = plans.find((p) => p.id === firstMember?.membership_plan_id);
    setPlanId(initialPlan?.id ?? "");
    setAmount(initialPlan ? String(initialPlan.price) : "0");
    setCurrency(initialPlan?.currency ?? "USD");
    setPaymentDate(getTodayIsoDate());
    setPaymentMethod("cash");
    setPaymentStatus("paid");
    setReferenceNote("");
    setSyncMemberStatus(true);
    setError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    const res = await recordPaymentAction({
      member_id: memberId,
      membership_plan_id: planId,
      amount,
      currency,
      payment_date: paymentDate,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      reference_note: referenceNote,
      sync_member_status: syncMemberStatus,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to record payment.");
      return;
    }
    setModalOpen(false);
    router.refresh();
  };

  const handleStatusChange = async (paymentId: string, nextStatus: PaymentStatus) => {
    await updatePaymentStatusAction(paymentId, nextStatus);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payment Records
          </h1>
          <p className="text-sm text-slate-500">
            Manual payment ledger for cash, card, bank transfer, and UPI transactions.
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          disabled={members.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: brandSecondaryColor }}
        >
          <Plus className="h-4 w-4" />
          Record Payment
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Collected (Paid)
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {formatCurrency(totals.paid, totals.currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pending
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {formatCurrency(totals.pending, totals.currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Overdue
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-700">
            {formatCurrency(totals.overdue, totals.currency)}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-3">
        {(["all", "paid", "pending", "overdue", "refunded"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
              statusFilter === tab
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {filteredPayments.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <CreditCard className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No payment records found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {p.member?.full_name ?? "Member"}
                      </p>
                      <p className="text-xs text-slate-500">{p.member?.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {p.membership_plan?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatDate(p.payment_date)}
                    </td>
                    <td className="px-5 py-3.5 capitalize text-slate-600">
                      {p.payment_method.replace("_", " ")}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge value={p.payment_status} />
                        <select
                          aria-label="Update payment status"
                          value={p.payment_status}
                          onChange={(e) =>
                            handleStatusChange(p.id, e.target.value as PaymentStatus)
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                        >
                          <option value="paid">Paid</option>
                          <option value="pending">Pending</option>
                          <option value="overdue">Overdue</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {p.reference_note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Manual Payment"
        description="Log a manual member payment (no online gateway)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div>
            <label className="block text-sm font-medium text-slate-700">Member</label>
            <select
              required
              value={memberId}
              onChange={(e) => handleMemberChange(e.target.value)}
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
              Membership Plan (optional)
            </label>
            <select
              value={planId}
              onChange={(e) => handlePlanChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="">Custom / no plan</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCurrency(p.price, p.currency)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700">Amount</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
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
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Date</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="cash">Cash</option>
                <option value="card">Card (POS)</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Reference / Receipt Note (optional)
            </label>
            <input
              type="text"
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="Receipt #1042"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={syncMemberStatus}
              onChange={(e) => setSyncMemberStatus(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Also update the member&apos;s payment status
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
              Save Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
