"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { InvitationPreview } from "@/types/database";

interface InviteRegisterFormProps {
  preview: InvitationPreview;
  token: string;
}

export function InviteRegisterForm({
  preview,
  token,
}: InviteRegisterFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [fullName, setFullName] = useState(preview.full_name ?? "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const completeAcceptance = async (
    supabase: ReturnType<typeof createClient>
  ) => {
    const { data, error: rpcError } = await supabase.rpc("accept_invitation", {
      p_token: token,
      p_full_name: fullName.trim() || null,
      p_phone: phone.trim() || null,
    });

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (row?.role === "member") {
      router.push(`/g/${preview.gym_slug}/portal`);
    } else {
      router.push("/dashboard");
    }
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === "register") {
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          setLoading(false);
          return;
        }
        const appOrigin =
          typeof window !== "undefined" ? window.location.origin : "";

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: preview.email,
          password,
          options: {
            emailRedirectTo: `${appOrigin}/auth/callback`,
            data: {
              invite_token: token,
              full_name: fullName.trim(),
              phone: phone.trim(),
            },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          setLoading(false);
          return;
        }

        if (data.session) {
          await completeAcceptance(supabase);
          return;
        }

        setNeedsConfirm(true);
        setLoading(false);
        return;
      }

      // Existing account login mode
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: preview.email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      await completeAcceptance(supabase);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to activate account.");
      setLoading(false);
    }
  };

  if (needsConfirm) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">
          Confirm your email to activate access
        </h2>
        <p className="text-sm text-slate-600">
          We sent a verification link to <strong>{preview.email}</strong>. Click it to
          finish joining <strong>{preview.gym_name}</strong>.
        </p>
        <Link
          href={`/g/${preview.gym_slug}`}
          className="inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
        >
          Back to {preview.gym_name} Login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`flex-1 rounded-lg py-2 transition ${
            mode === "register" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
          }`}
        >
          New Password
        </button>
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`flex-1 rounded-lg py-2 transition ${
            mode === "login" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
          }`}
        >
          Existing Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Invited Email
          </label>
          <input
            type="email"
            disabled
            value={preview.email}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600"
          />
        </div>

        {mode === "register" ? (
          <>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Phone (optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              />
            </div>
          </>
        ) : null}

        <div>
          <label className="block text-sm font-medium text-slate-700">
            {mode === "register" ? "Create Password" : "Your Password"}
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
          style={{ backgroundColor: preview.secondary_color }}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {mode === "register"
            ? `Activate ${preview.role === "trainer" ? "Trainer" : "Member"} Access`
            : "Sign In & Accept Invitation"}
        </button>
      </form>
    </div>
  );
}
