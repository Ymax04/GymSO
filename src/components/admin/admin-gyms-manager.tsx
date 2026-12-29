"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Download, Loader2, Search, ShieldCheck, Users } from "lucide-react";
import { updateGymAccountAction } from "@/lib/actions/admin-actions";
import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import type {
  AdminGymSummary,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@/types/database";

interface AdminGymsManagerProps {
  gyms: AdminGymSummary[];
}

export function AdminGymsManager({ gyms }: AdminGymsManagerProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gyms.filter((g) => {
      if (statusFilter !== "all" && g.subscription_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q) ||
        (g.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [gyms, search, statusFilter]);

  const totalMembers = gyms.reduce((acc, g) => acc + Number(g.member_count || 0), 0);
  const activeGyms = gyms.filter(
    (g) => g.is_active && g.subscription_status !== "suspended"
  ).length;
  const suspendedGyms = gyms.filter(
    (g) => !g.is_active || g.subscription_status === "suspended"
  ).length;

  const handleUpdate = async (
    gym: AdminGymSummary,
    patch: Partial<{
      subscription_plan: SubscriptionPlan;
      subscription_status: SubscriptionStatus;
      is_active: boolean;
    }>
  ) => {
    setError("");
    setSavingId(gym.id);
    const res = await updateGymAccountAction({
      gym_id: gym.id,
      subscription_plan: patch.subscription_plan ?? gym.subscription_plan,
      subscription_status: patch.subscription_status ?? gym.subscription_status,
      is_active: patch.is_active ?? gym.is_active,
    });
    setSavingId(null);

    if (!res.ok) {
      setError(res.error ?? "Failed to update gym account.");
      return;
    }
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          GymSO Super Admin
        </h1>
        <p className="text-sm text-slate-500">
          Monitor registered gyms, manage account access, and oversee subscriptions.
        </p>
      </div>

      {/* Platform KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Registered Gyms</span>
            <Building2 className="h-5 w-5 text-slate-700" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{gyms.length}</p>
          <p className="mt-1 text-xs text-slate-500">{activeGyms} active</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Suspended / Inactive</span>
            <ShieldCheck className="h-5 w-5 text-rose-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{suspendedGyms}</p>
          <p className="mt-1 text-xs text-slate-500">Blocked from dashboard &amp; portal</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Platform Members</span>
            <Users className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{totalMembers}</p>
          <p className="mt-1 text-xs text-slate-500">Across all tenant gyms</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search gym name, slug, email..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", "active", "trial", "past_due", "suspended"] as const).map((tab) => (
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
              {tab.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Gyms Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {filtered.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">
            No registered gyms match your filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Gym</th>
                  <th className="px-5 py-3">Members / Staff</th>
                  <th className="px-5 py-3">Plan Tier</th>
                  <th className="px-5 py-3">Subscription</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3">Recovery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((gym) => {
                  const busy = savingId === gym.id;
                  return (
                    <tr key={gym.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{gym.name}</p>
                        <p className="font-mono text-xs text-slate-500">/g/{gym.slug}</p>
                        {gym.email ? (
                          <p className="text-xs text-slate-400">{gym.email}</p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <div>
                          <strong>{gym.active_member_count}</strong> active /{" "}
                          {gym.member_count} total members
                        </div>
                        <div>{gym.staff_count} staff accounts</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label="Subscription plan tier"
                          disabled={busy}
                          value={gym.subscription_plan}
                          onChange={(e) =>
                            handleUpdate(gym, {
                              subscription_plan: e.target.value as SubscriptionPlan,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium capitalize"
                        >
                          <option value="free">Free</option>
                          <option value="growth">Growth</option>
                          <option value="pro">Pro</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <StatusBadge value={gym.subscription_status} />
                          <select
                            aria-label="Subscription status"
                            disabled={busy}
                            value={gym.subscription_status}
                            onChange={(e) =>
                              handleUpdate(gym, {
                                subscription_status: e.target.value as SubscriptionStatus,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="trial">Trial</option>
                            <option value="active">Active</option>
                            <option value="past_due">Past Due</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleUpdate(gym, { is_active: !gym.is_active })
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            gym.is_active
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                          }`}
                        >
                          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                          {gym.is_active ? "Enabled" : "Disabled"}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDate(gym.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <a
                          href={`/api/admin/gyms/${gym.id}/export`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Export JSON
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
