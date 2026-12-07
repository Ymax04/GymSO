"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Edit2,
  Link2,
  Loader2,
  Plus,
  Power,
  Search,
} from "lucide-react";
import {
  createMemberAction,
  createMemberInvitationAction,
  toggleMemberStatusAction,
  updateMemberAction,
} from "@/lib/actions/member-actions";
import {
  computeExpiryDate,
  formatDate,
  getMemberEffectiveStatus,
  getTodayIsoDate,
} from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type {
  Member,
  MemberInvitation,
  MemberPaymentStatus,
  MembershipPlan,
  MemberStatus,
  Profile,
} from "@/types/database";

interface MembersManagerProps {
  gymSlug: string;
  brandSecondaryColor: string;
  initialMembers: Member[];
  plans: MembershipPlan[];
  invitations: MemberInvitation[];
  trainers: Pick<Profile, "id" | "full_name">[];
}

export function MembersManager({
  gymSlug,
  brandSecondaryColor,
  initialMembers,
  plans,
  invitations,
  trainers,
}: MembersManagerProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "expired" | "inactive">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [inviteModalUrl, setInviteModalUrl] = useState<string | null>(null);
  const [inviteModalMember, setInviteModalMember] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [assignedTrainerId, setAssignedTrainerId] = useState("");
  const [planId, setPlanId] = useState("");
  const [joiningDate, setJoiningDate] = useState(getTodayIsoDate());
  const [expiryDate, setExpiryDate] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<MemberPaymentStatus>("pending");
  const [status, setStatus] = useState<MemberStatus>("active");
  const [notes, setNotes] = useState("");

  const activePlans = plans.filter((p) => p.is_active);

  const pendingInviteByMember = useMemo(() => {
    const map = new Map<string, MemberInvitation>();
    for (const inv of invitations) {
      if (inv.member_id && inv.status === "pending") {
        map.set(inv.member_id, inv);
      }
    }
    return map;
  }, [invitations]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialMembers.filter((m) => {
      const eff = getMemberEffectiveStatus(m);
      if (filter !== "all" && eff !== filter) return false;
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialMembers, search, filter]);

  const openAddModal = () => {
    setEditingMember(null);
    setFullName("");
    setEmail("");
    setUsername("");
    setPassword("");
    setPhone("");
    setAssignedTrainerId("");
    const defaultPlan = activePlans[0]?.id ?? "";
    setPlanId(defaultPlan);
    const today = getTodayIsoDate();
    setJoiningDate(today);
    const selectedPlan = plans.find((p) => p.id === defaultPlan);
    setExpiryDate(selectedPlan ? computeExpiryDate(today, selectedPlan.duration_days) : "");
    setPaymentStatus("pending");
    setStatus("active");
    setNotes("");
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (m: Member) => {
    setEditingMember(m);
    setFullName(m.full_name);
    setEmail(m.email);
    setUsername(m.username ?? "");
    setPassword("");
    setPhone(m.phone ?? "");
    setAssignedTrainerId(m.assigned_trainer_id ?? "");
    setPlanId(m.membership_plan_id ?? "");
    setJoiningDate(m.joining_date);
    setExpiryDate(m.expiry_date ?? "");
    setPaymentStatus(m.payment_status);
    setStatus(m.status);
    setNotes(m.notes ?? "");
    setFormError("");
    setModalOpen(true);
  };

  const handlePlanOrJoiningChange = (nextPlanId: string, nextJoining: string) => {
    setPlanId(nextPlanId);
    setJoiningDate(nextJoining);
    const selected = plans.find((p) => p.id === nextPlanId);
    if (selected && nextJoining) {
      setExpiryDate(computeExpiryDate(nextJoining, selected.duration_days));
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);

    const payload = {
      full_name: fullName,
      email,
      phone,
      assigned_trainer_id: assignedTrainerId,
      membership_plan_id: planId,
      joining_date: joiningDate,
      expiry_date: expiryDate,
      payment_status: paymentStatus,
      status,
      notes,
      ...(!editingMember ? { username, password } : {}),
    };

    const res = editingMember
      ? await updateMemberAction(editingMember.id, payload)
      : await createMemberAction(payload);

    setSaving(false);
    if (!res.ok) {
      setFormError(res.error ?? "Failed to save member.");
      return;
    }

    setModalOpen(false);
    router.refresh();
  };

  const handleToggleStatus = async (m: Member) => {
    setBusyId(m.id);
    const nextStatus = m.status === "active" ? "inactive" : "active";
    await toggleMemberStatusAction(m.id, nextStatus);
    setBusyId(null);
    router.refresh();
  };

  const handleGenerateInvite = async (m: Member) => {
    setBusyId(m.id);
    const res = await createMemberInvitationAction(m.id);
    setBusyId(null);
    if (!res.ok || !res.data) {
      alert(res.error ?? "Unable to create invitation link.");
      return;
    }
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    setInviteModalMember(m.full_name);
    setInviteModalUrl(`${origin}${res.data.path}`);
    setCopied(false);
    router.refresh();
  };

  const handleCopy = async () => {
    if (!inviteModalUrl) return;
    await navigator.clipboard.writeText(inviteModalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Members</h1>
          <p className="text-sm text-slate-500">
            Add, edit, deactivate members, track plan expiry, and send unique portal invites.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90"
          style={{ backgroundColor: brandSecondaryColor }}
        >
          <Plus className="h-4 w-4" />
          Add Member
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", "active", "expired", "inactive"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === tab
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Members Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {filteredMembers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No members found</p>
            <p className="mt-1 text-xs text-slate-500">
              Add your first member or adjust your search/filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Joining / Expiry</th>
                  <th className="px-5 py-3">Membership</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Portal Access</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((m) => {
                  const effStatus = getMemberEffectiveStatus(m);
                  const pendingInvite = pendingInviteByMember.get(m.id);
                  const isBusy = busyId === m.id;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{m.full_name}</p>
                        <p className="text-xs text-slate-500">{m.email}</p>
                        {m.phone ? (
                          <p className="text-xs text-slate-400">{m.phone}</p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {m.membership_plan?.name ?? (
                          <span className="text-slate-400">No plan</span>
                        )}
                        {m.assigned_trainer ? (
                          <p className="mt-1 text-xs text-slate-500">
                            Trainer: {m.assigned_trainer.full_name}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <div>Joined: {formatDate(m.joining_date)}</div>
                        <div>Expires: {formatDate(m.expiry_date)}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={effStatus} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={m.payment_status} />
                      </td>
                      <td className="px-5 py-3.5">
                        {m.user_id ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                              <Check className="h-3 w-3" /> {m.username ?? "Linked"}
                            </span>
                          </div>
                        ) : pendingInvite ? (
                          <button
                            type="button"
                            onClick={() => {
                              const origin =
                                typeof window !== "undefined" ? window.location.origin : "";
                              setInviteModalMember(m.full_name);
                              setInviteModalUrl(
                                `${origin}/g/${gymSlug}/register?invite=${pendingInvite.token}`
                              );
                              setCopied(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 hover:bg-amber-100"
                          >
                            <Link2 className="h-3 w-3" /> Invite Pending
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleGenerateInvite(m)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <Link2 className="h-3 w-3" /> Send Invite
                          </button>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Edit member"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleStatus(m)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                            title={m.status === "active" ? "Deactivate member" : "Activate member"}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          {!m.user_id && pendingInvite ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleGenerateInvite(m)}
                              className="rounded-lg px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                              title="Regenerate invite link"
                            >
                              New Link
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Member Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMember ? "Edit Member" : "Add New Member"}
        description="Assign a membership plan to automatically calculate the expiry date."
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            {!editingMember ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Member Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="sam.rivera"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Temporary Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Share this securely with the member. GymSO does not store it.
                  </p>
                </div>
              </>
            ) : null}

            <div>
              <label className="block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Membership Plan
              </label>
              <select
                value={planId}
                onChange={(e) => handlePlanOrJoiningChange(e.target.value, joiningDate)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="">No plan assigned</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.duration_days} days) {!p.is_active ? "— Inactive" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Assigned Trainer (optional)
              </label>
              <select
                value={assignedTrainerId}
                onChange={(e) => setAssignedTrainerId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="">No trainer assigned</option>
                {trainers.map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {trainer.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Joining Date
              </label>
              <input
                type="date"
                required
                value={joiningDate}
                onChange={(e) => handlePlanOrJoiningChange(planId, e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Expiry Date
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as MemberPaymentStatus)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Account Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MemberStatus)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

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
              {editingMember ? "Save Changes" : "Create Member"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Invitation Link Modal */}
      <Modal
        open={Boolean(inviteModalUrl)}
        onClose={() => setInviteModalUrl(null)}
        title={`Portal Invitation for ${inviteModalMember}`}
        description="Share this unique link so your member can create their password and access their portal."
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs break-all text-slate-700">
            {inviteModalUrl}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Invite Link"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
