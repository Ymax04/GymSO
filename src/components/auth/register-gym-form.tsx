"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { slugifyGymName } from "@/lib/utils";
import { createGymSchema } from "@/lib/validations";
import { ResendOwnerVerification } from "@/components/auth/resend-owner-verification";

export function RegisterGymForm() {
  const router = useRouter();
  const [gymName, setGymName] = useState("");
  const [gymSlug, setGymSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  const handleGymNameChange = (value: string) => {
    setGymName(value);
    if (!slugEdited) {
      setGymSlug(slugifyGymName(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const validation = createGymSchema.safeParse({
      gymName,
      gymSlug,
      ownerName,
      phone,
    });
    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? "Please check your gym details.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const cleanSlug = validation.data.gymSlug;
      const appOrigin = typeof window !== "undefined" ? window.location.origin : "";

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${appOrigin}/auth/callback`,
          data: {
            signup_type: "gym_owner",
            full_name: validation.data.ownerName,
            gym_name: validation.data.gymName,
            gym_slug: cleanSlug,
            phone: validation.data.phone || "",
          },
        },
      });

      if (signUpError) {
        const rateLimited =
          signUpError.status === 429 ||
          /rate.?limit|too many|emails per hour/i.test(signUpError.message);
        setError(
          rateLimited
            ? "Email delivery is temporarily limited to 2 messages per hour. Please wait before trying again."
            : signUpError.message
        );
        setLoading(false);
        return;
      }

      if (signUpData.session) {
        const { error: rpcError } = await supabase.rpc("create_gym_for_owner", {
          p_gym_name: validation.data.gymName,
          p_gym_slug: cleanSlug,
          p_owner_name: validation.data.ownerName,
          p_phone: validation.data.phone || null,
        });

        if (rpcError) {
          if (rpcError.message.includes("gyms_slug_key") || rpcError.message.includes("duplicate")) {
            setError("That gym URL slug is already taken. Sign in and choose a different slug on onboarding.");
          } else {
            setError(rpcError.message);
          }
          setLoading(false);
          return;
        }

        router.push("/dashboard");
        router.refresh();
        return;
      }

      // Email confirmation required in Supabase Auth settings
      setNeedsEmailConfirm(true);
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create gym account.");
      setLoading(false);
    }
  };

  if (needsEmailConfirm) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">
          Confirm your email to launch {gymName}
        </h2>
        <p className="text-sm text-slate-600">
          We sent a verification link to <strong>{email}</strong>. Click the link in
          your inbox to verify your account and open your GymSO owner dashboard.
        </p>
        <ResendOwnerVerification email={email} />
        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="gymName" className="block text-sm font-medium text-slate-700">
            Gym Name
          </label>
          <input
            id="gymName"
            type="text"
            required
            value={gymName}
            onChange={(e) => handleGymNameChange(e.target.value)}
            placeholder="Iron Peak Fitness"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="gymSlug" className="block text-sm font-medium text-slate-700">
            Unique Member Portal URL
          </label>
          <div className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-300 bg-slate-50 focus-within:border-blue-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/20">
            <span className="flex items-center border-r border-slate-200 bg-slate-100 px-3 text-xs font-medium text-slate-500">
              gymso.app/g/
            </span>
            <input
              id="gymSlug"
              type="text"
              required
              value={gymSlug}
              onChange={(e) => {
                setSlugEdited(true);
                setGymSlug(slugifyGymName(e.target.value));
              }}
              placeholder="iron-peak-fitness"
              className="w-full bg-transparent px-3 py-2.5 text-sm text-slate-900 outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="ownerName" className="block text-sm font-medium text-slate-700">
            Your Full Name
          </label>
          <input
            id="ownerName"
            type="text"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="Alex Morgan"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
            Phone (optional)
          </label>
          <input
            id="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 234 5678"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="email" className="block text-sm font-medium text-slate-700">
            Work Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@ironpeak.com"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="password" className="block text-sm font-medium text-slate-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Creating your gym..." : "Create Gym & Open Dashboard"}
      </button>

      <p className="text-center text-sm text-slate-600">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
          Sign in
        </Link>
      </p>
    </form>
  );
}
