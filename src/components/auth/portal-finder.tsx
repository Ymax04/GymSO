"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { slugifyGymName } from "@/lib/utils";

export function PortalFinder() {
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = slugifyGymName(slug);
    if (cleaned.length < 2) {
      setError("Enter a valid gym slug (at least 2 characters).");
      return;
    }
    setError("");
    router.push(`/g/${cleaned}`);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor="gym-slug" className="sr-only">
          Gym portal slug
        </label>
        <div className="flex overflow-hidden rounded-xl border border-slate-300 bg-slate-50 focus-within:border-blue-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/20">
          <span className="flex items-center border-r border-slate-200 bg-slate-100 px-3 text-xs font-medium text-slate-500">
            /g/
          </span>
          <input
            id="gym-slug"
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="your-gym-name"
            className="w-full bg-transparent px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
        </div>
        {error ? <p className="mt-1.5 text-xs text-rose-600">{error}</p> : null}
      </div>
      <button
        type="submit"
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
      >
        Go to Gym Portal
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
