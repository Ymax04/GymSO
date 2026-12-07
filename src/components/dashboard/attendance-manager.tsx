"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Loader2, Search, Trash2 } from "lucide-react";
import {
  deleteAttendanceAction,
  recordAttendanceAction,
} from "@/lib/actions/operations-actions";
import { formatDate, formatDateTime, getMemberEffectiveStatus, getTodayIsoDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import type { AttendanceRecord, Member } from "@/types/database";

interface AttendanceManagerProps {
  brandSecondaryColor: string;
  members: Member[];
  records: AttendanceRecord[];
}

export function AttendanceManager({
  brandSecondaryColor,
  members,
  records,
}: AttendanceManagerProps) {
  const router = useRouter();
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [checkInDate, setCheckInDate] = useState(getTodayIsoDate());
  const [notes, setNotes] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === "active"),
    [members]
  );

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (dateFilter && r.check_in_date !== dateFilter) return false;
      if (!q) return true;
      const name = r.member?.full_name?.toLowerCase() ?? "";
      const email = r.member?.email?.toLowerCase() ?? "";
      return name.includes(q) || email.includes(q);
    });
  }, [records, dateFilter, search]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId) {
      setError("Please select a member to check in.");
      return;
    }
    setError("");
    setSubmitting(true);
    const res = await recordAttendanceAction({
      member_id: selectedMemberId,
      check_in_date: checkInDate,
      notes,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to record check-in.");
      return;
    }
    setSelectedMemberId("");
    setNotes("");
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    await deleteAttendanceAction(id);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Attendance &amp; Check-ins
        </h1>
        <p className="text-sm text-slate-500">
          Record daily member check-ins and inspect attendance history.
        </p>
      </div>

      {/* Quick Check-in Card */}
      <form
        onSubmit={handleCheckIn}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <h2 className="text-base font-semibold text-slate-900">Record Daily Check-in</h2>
        {error ? (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-slate-600">Member</label>
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600"
            >
              <option value="">Select active member...</option>
              {activeMembers.map((m) => {
                const eff = getMemberEffectiveStatus(m);
                return (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.email}) {eff === "expired" ? "— Expired" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-600">Date</label>
            <input
              type="date"
              required
              value={checkInDate}
              onChange={(e) => setCheckInDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600">
              Note (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Morning session"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: brandSecondaryColor }}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarCheck className="h-4 w-4" />
              )}
              Check In
            </button>
          </div>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          {dateFilter ? (
            <button
              type="button"
              onClick={() => setDateFilter("")}
              className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {/* History Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {filteredRecords.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No attendance records match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Check-in Date</th>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Visit</th>
                  <th className="px-5 py-3">Membership</th>
                  <th className="px-5 py-3">Notes</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {row.member?.full_name ?? "Member"}
                      </p>
                      <p className="text-xs text-slate-500">{row.member?.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {formatDate(row.check_in_date)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDateTime(row.checked_in_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      {row.checked_out_at ? (
                        <span className="text-xs text-slate-500">
                          Out {formatDateTime(row.checked_out_at)}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          In now
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {row.member ? (
                        <StatusBadge value={getMemberEffectiveStatus(row.member)} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {row.notes || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(row.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove check-in"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
