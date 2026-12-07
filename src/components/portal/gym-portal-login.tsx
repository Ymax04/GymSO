"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getMemberLoginEmail } from "@/lib/utils";
import type { PublicGymBranding } from "@/types/database";

interface GymPortalLoginProps {
  gym: PublicGymBranding;
  nextPath?: string;
  initialError?: string;
}

export function GymPortalLogin({
  gym,
  nextPath,
  initialError,
}: GymPortalLoginProps) {
  const router = useRouter();
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError ?? "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: usernameOrEmail.includes("@")
          ? usernameOrEmail.trim().toLowerCase()
          : getMemberLoginEmail(gym.id, usernameOrEmail),
        password,
      });

      if (signInError || !data.user) {
        setError(signInError?.message ?? "Invalid email or password.");
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, gym_id, is_active")
        .eq("id", data.user.id)
        .maybeSingle();

      if (!profile || !profile.is_active) {
        await supabase.auth.signOut();
        setError("Account is inactive or not registered.");
        setLoading(false);
        return;
      }

      if (profile.gym_id !== gym.id) {
        await supabase.auth.signOut();
        setError(`This account does not belong to ${gym.name}.`);
        setLoading(false);
        return;
      }

      if (profile.role === "member") {
        const dest =
          nextPath && nextPath.startsWith(`/g/${gym.slug}/portal`)
            ? nextPath
            : `/g/${gym.slug}/portal`;
        router.push(dest);
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in.");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div>
        <label htmlFor="member-username" className="block text-sm font-medium text-slate-700">
          Username or invited email
        </label>
        <input
          id="member-username"
          type="text"
          required
          autoComplete="username"
          value={usernameOrEmail}
          onChange={(e) => setUsernameOrEmail(e.target.value)}
          placeholder="your username"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
        />
      </div>

      <div>
        <label
          htmlFor="member-password"
          className="block text-sm font-medium text-slate-700"
        >
          Password
        </label>
        <input
          id="member-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
        style={{ backgroundColor: gym.secondary_color }}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Lock className="h-4 w-4" />
        )}
        {loading ? "Signing in..." : `Sign in to ${gym.name}`}
      </button>
    </form>
  );
}
