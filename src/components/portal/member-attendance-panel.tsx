"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Clock3, LogOut, Loader2 } from "lucide-react";
import { memberCheckInAction, memberCheckOutAction } from "@/lib/actions/operations-actions";
import { formatDateTime } from "@/lib/utils";
import type { AttendanceRecord } from "@/types/database";

interface MemberAttendancePanelProps {
  gymSlug: string;
  brandSecondaryColor: string;
  activeVisit: AttendanceRecord | null;
  records: AttendanceRecord[];
}

function formatElapsed(start: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(start).getTime()) / 1000));
  const hours = Math.floor(seconds / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}:${remainder}`;
}

export function MemberAttendancePanel({
  gymSlug,
  brandSecondaryColor,
  activeVisit,
  records,
}: MemberAttendancePanelProps) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const updateAttendance = async (checkIn: boolean) => {
    setBusy(true);
    setError("");
    const result = checkIn
      ? await memberCheckInAction(gymSlug)
      : await memberCheckOutAction(gymSlug);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not update your gym visit.");
      return;
    }
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 text-slate-700">
            {activeVisit ? <Clock3 className="h-5 w-5" /> : <CalendarCheck className="h-5 w-5" />}
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {activeVisit ? "Your gym session is in progress" : "Ready for your session?"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {activeVisit
              ? `Checked in at ${formatDateTime(activeVisit.checked_in_at)}`
              : "Check in when you arrive. Your visit will close automatically after two hours."}
          </p>
          {error ? (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
          {activeVisit ? (
            <>
              <p className="mt-5 font-mono text-4xl font-semibold tabular-nums tracking-tight text-slate-900">
                {formatElapsed(
                  activeVisit.checked_in_at,
                  now ?? new Date(activeVisit.checked_in_at).getTime()
                )}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void updateAttendance(false)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-900 px-7 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                I&apos;m Out
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void updateAttendance(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: brandSecondaryColor }}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarCheck className="h-4 w-4" />}
              I&apos;m In
            </button>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Visit History</h2>
          <p className="text-xs text-slate-500">Your recorded gym sessions</p>
        </div>
        {records.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            No gym visits recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {records.map((visit) => (
              <div key={visit.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {formatDateTime(visit.checked_in_at)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {visit.checked_out_at
                      ? `Checked out ${formatDateTime(visit.checked_out_at)}`
                      : "Currently checked in"}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-medium text-slate-700">
                  {formatElapsed(
                    visit.checked_in_at,
                    visit.checked_out_at
                      ? new Date(visit.checked_out_at).getTime()
                      : now ?? new Date(visit.checked_in_at).getTime()
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
