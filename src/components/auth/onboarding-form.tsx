"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { completeOwnerOnboardingAction } from "@/lib/actions/auth-actions";
import { slugifyGymName } from "@/lib/utils";

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const router = useRouter();
  const [gymName, setGymName] = useState("");
  const [gymSlug, setGymSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [ownerName, setOwnerName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await completeOwnerOnboardingAction({
      gymName,
      gymSlug,
      ownerName,
      phone,
    });
    if (!res.ok) {
      setError(res.error ?? "Could not create gym.");
      setLoading(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div>
        <label htmlFor="ob-gym-name" className="block text-sm font-medium text-slate-700">
          Gym Name
        </label>
        <input
          id="ob-gym-name"
          type="text"
          required
          value={gymName}
          onChange={(e) => {
            setGymName(e.target.value);
            if (!slugEdited) setGymSlug(slugifyGymName(e.target.value));
          }}
          placeholder="Iron Peak Fitness"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div>
        <label htmlFor="ob-gym-slug" className="block text-sm font-medium text-slate-700">
          Portal URL Slug
        </label>
        <div className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-300 bg-slate-50">
          <span className="flex items-center border-r border-slate-200 bg-slate-100 px-3 text-xs font-medium text-slate-500">
            /g/
          </span>
          <input
            id="ob-gym-slug"
            type="text"
            required
            value={gymSlug}
            onChange={(e) => {
              setSlugEdited(true);
              setGymSlug(slugifyGymName(e.target.value));
            }}
            placeholder="iron-peak-fitness"
            className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="ob-owner-name" className="block text-sm font-medium text-slate-700">
          Owner Name
        </label>
        <input
          id="ob-owner-name"
          type="text"
          required
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div>
        <label htmlFor="ob-phone" className="block text-sm font-medium text-slate-700">
          Phone (optional)
        </label>
        <input
          id="ob-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Complete Setup
      </button>
    </form>
  );
}
