"use client";

import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { getLiveGymCrowdCountAction } from "@/lib/actions/operations-actions";

export function LiveCrowdCount({
  gymSlug,
}: {
  gymSlug: string;
}) {
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    const refresh = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      const result = await getLiveGymCrowdCountAction(gymSlug);
      requestInFlight = false;

      if (!active) return;
      if (!result.ok || !result.data) {
        setError(result.error ?? "Live crowd count is unavailable.");
        return;
      }

      setError("");
      setCount(result.data.count);
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 20_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [gymSlug]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs" aria-live="polite">
      <div className="flex items-center justify-between text-sm font-medium text-slate-500">
        <span>Members at the Gym</span>
        <Users className="h-5 w-5 text-blue-600" />
      </div>
      {error ? (
        <p role="status" className="mt-3 text-sm text-rose-700">
          Crowd count unavailable
        </p>
      ) : (
        <p className="mt-3 text-3xl font-bold text-slate-900">
          {count === null ? "…" : count}
        </p>
      )}
      <p className="mt-1 text-xs text-slate-500">Updates every 20 seconds</p>
    </div>
  );
}
