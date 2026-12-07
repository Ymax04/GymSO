import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CreditCard,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireStaffContext } from "@/lib/auth";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getMemberEffectiveStatus,
  getTodayIsoDate,
} from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import type { AttendanceRecord, Member, PaymentRecord } from "@/types/database";

export default async function DashboardOverviewPage() {
  const ctx = await requireStaffContext(["gym_owner", "trainer"]);
  const gym = ctx.gym!;
  const isOwner = ctx.profile.role === "gym_owner";
  const today = getTodayIsoDate();

  const supabase = await createClient();

  const [membersRes, todayAttendanceRes, recentAttendanceRes, paymentsRes] =
    await Promise.all([
      supabase
        .from("members")
        .select("*, membership_plan:membership_plans(id, name, price, currency, duration_days)")
        .eq("gym_id", gym.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("attendance")
        .select("id", { count: "exact", head: true })
        .eq("gym_id", gym.id)
        .eq("check_in_date", today),
      supabase
        .from("attendance")
        .select("*, member:members(id, full_name, email, status, expiry_date)")
        .eq("gym_id", gym.id)
        .order("checked_in_at", { ascending: false })
        .limit(6),
      isOwner
        ? supabase
            .from("payments")
            .select("*, member:members(id, full_name, email)")
            .eq("gym_id", gym.id)
            .order("payment_date", { ascending: false })
        : Promise.resolve({ data: [] as PaymentRecord[] }),
    ]);

  const members = (membersRes.data ?? []) as Member[];
  const recentAttendance = (recentAttendanceRes.data ?? []) as AttendanceRecord[];
  const payments = (paymentsRes.data ?? []) as PaymentRecord[];

  const activeMembers = members.filter(
    (m) => getMemberEffectiveStatus(m, today) === "active"
  );
  const expiredMembers = members.filter(
    (m) => getMemberEffectiveStatus(m, today) === "expired"
  );
  const todayCheckIns = todayAttendanceRes.count ?? 0;

  const totalCollected = payments
    .filter((p) => p.payment_status === "paid")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const outstandingCount = payments.filter(
    (p) => p.payment_status === "pending" || p.payment_status === "overdue"
  ).length;
  const primaryCurrency = payments[0]?.currency ?? "USD";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {gym.name} Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Real-time overview of memberships, check-ins, and operations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/attendance"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <CalendarCheck className="h-4 w-4" />
            Check-in Member
          </Link>
          <Link
            href="/dashboard/members"
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:opacity-90"
            style={{ backgroundColor: gym.secondary_color }}
          >
            <Users className="h-4 w-4" />
            Manage Members
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Active Members</span>
            <Users className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {activeMembers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Out of {members.length} total members
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Expired Memberships
            </span>
            <AlertCircle className="h-5 w-5 text-rose-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {expiredMembers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Require renewal or follow-up
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Today&apos;s Check-ins
            </span>
            <CalendarCheck className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {todayCheckIns}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatDate(today)}</p>
        </div>

        {isOwner ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Total Collected
              </span>
              <CreditCard className="h-5 w-5 text-slate-700" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {formatCurrency(totalCollected, primaryCurrency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {outstandingCount} pending / overdue record{outstandingCount === 1 ? "" : "s"}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Portal URL
              </span>
            </div>
            <p className="mt-3 truncate font-mono text-sm font-semibold text-slate-900">
              /g/{gym.slug}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Share with members to access workouts
            </p>
          </div>
        )}
      </div>

      {/* Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Expired / Attention Required */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Expired &amp; Attention Needed
              </h2>
              <p className="text-xs text-slate-500">
                Members whose plan expiry date has passed
              </p>
            </div>
            <Link
              href="/dashboard/members"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {expiredMembers.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                No expired memberships right now.
              </p>
            ) : (
              expiredMembers.slice(0, 5).map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {member.full_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {member.membership_plan?.name ?? "No plan"} · Expired{" "}
                      {formatDate(member.expiry_date)}
                    </p>
                  </div>
                  <StatusBadge value="expired" />
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent Check-ins */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Check-ins
              </h2>
              <p className="text-xs text-slate-500">Latest daily gym attendance</p>
            </div>
            <Link
              href="/dashboard/attendance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Attendance <ArrowRight className="h-3.5 w-3.5" />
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
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {row.member?.full_name ?? "Member"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {formatDateTime(row.checked_in_at)}
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      row.checked_out_at
                        ? "bg-slate-100 text-slate-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {row.checked_out_at ? formatDate(row.check_in_date) : "In now"}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Recent Payments (Owner only) */}
      {isOwner ? (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Payment Records
              </h2>
              <p className="text-xs text-slate-500">Manual payment ledger</p>
            </div>
            <Link
              href="/dashboard/payments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              All payments <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {payments.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No manual payments recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.slice(0, 5).map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {payment.member?.full_name ?? "Member"}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {formatDate(payment.payment_date)}
                      </td>
                      <td className="px-5 py-3 capitalize text-slate-600">
                        {payment.payment_method.replace("_", " ")}
                      </td>
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        {formatCurrency(payment.amount, payment.currency)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge value={payment.payment_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
