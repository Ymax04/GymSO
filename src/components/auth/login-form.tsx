"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ResendOwnerVerification } from "@/components/auth/resend-owner-verification";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
}

export function LoginForm({ nextPath, initialError }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError || !data.user) {
        setError(signInError?.message ?? "Invalid email or password.");
        setLoading(false);
        return;
      }

      // Check user profile & role to route appropriately
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, gym_id, is_active, gyms(slug)")
        .eq("id", data.user.id)
        .maybeSingle();

      if (!profile) {
        // Check if metadata has pending gym creation
        const meta = (data.user.user_metadata ?? {}) as Record<string, string | undefined>;
        if (meta.signup_type === "gym_owner" && meta.gym_name && meta.gym_slug) {
          await supabase.rpc("create_gym_for_owner", {
            p_gym_name: meta.gym_name,
            p_gym_slug: meta.gym_slug,
            p_owner_name: meta.full_name ?? data.user.email ?? "Gym Owner",
            p_phone: meta.phone ?? null,
          });
          router.push("/dashboard");
          router.refresh();
          return;
        }
        router.push("/onboarding");
        router.refresh();
        return;
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();
        setError("Your account has been deactivated. Contact your administrator.");
        setLoading(false);
        return;
      }

      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      if (profile.role === "super_admin") {
        router.push("/admin");
      } else if (profile.role === "member") {
        const gymObj = Array.isArray(profile.gyms) ? profile.gyms[0] : profile.gyms;
        if (gymObj?.slug) {
          router.push(`/g/${gymObj.slug}/portal`);
        } else {
          setError("No gym portal linked to this member account.");
          setLoading(false);
          return;
        }
      } else if (!profile.gym_id) {
        router.push("/onboarding");
      } else {
        router.push("/dashboard");
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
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
        <label htmlFor="email" className="block text-sm font-medium text-slate-700">
          Email address
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="owner@yourgym.com"
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-slate-700">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Lock className="h-4 w-4" />
        )}
        {loading ? "Signing in..." : "Sign in to GymSO"}
      </button>

      <p className="text-center text-sm text-slate-600">
        New gym owner?{" "}
        <Link href="/register" className="font-semibold text-blue-600 hover:text-blue-700">
          Create your gym account
        </Link>
      </p>
      <ResendOwnerVerification email={email} />
    </form>
  );
}
