import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CreditCard,
  Dumbbell,
  Palette,
  ShieldCheck,
  Users,
} from "lucide-react";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { PortalFinder } from "@/components/auth/portal-finder";

const FEATURES = [
  {
    icon: Palette,
    title: "White-Label Member Portals",
    description:
      "Every gym gets its own branded URL (/g/your-gym) with custom logo, brand colors, and isolated member login.",
  },
  {
    icon: Users,
    title: "Member & Plan Management",
    description:
      "Add members, assign membership plans, track expiry dates automatically, and send unique portal invitation links.",
  },
  {
    icon: CalendarCheck,
    title: "Daily Check-Ins & History",
    description:
      "Record member check-ins in one click and review attendance patterns across your gym and individual member profiles.",
  },
  {
    icon: CreditCard,
    title: "Manual Payment Ledger",
    description:
      "Log cash, card, bank transfer, or UPI payments with statuses, receipts notes, and real-time revenue summaries.",
  },
  {
    icon: Dumbbell,
    title: "Workout Builder & Tracking",
    description:
      "Trainers and owners build structured weekly workout plans, assign them to members, and track completed sessions.",
  },
  {
    icon: ShieldCheck,
    title: "Strict Multi-Tenant RLS",
    description:
      "Shared PostgreSQL database protected by Supabase Row Level Security so gyms can never view each other's data.",
  },
];

export default function HomePage() {
  const configured = hasSupabaseEnv();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Dumbbell className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              GymSO
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              Start your gym
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {!configured ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">
          <strong>Setup required:</strong> Add{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
            NEXT_PUBLIC_SUPABASE_URL
          </code>{" "}
          and{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>{" "}
          to <code className="font-mono text-xs">.env.local</code> and run the SQL
          migrations in <code className="font-mono text-xs">supabase/migrations/</code>.
        </div>
      ) : null}

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs">
                <Building2 className="h-3.5 w-3.5 text-blue-600" />
                Multi-Tenant White-Label Gym SaaS
              </span>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                Run your gym operations and give every member their own branded portal.
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
                GymSO unifies member management, membership plans, daily check-ins, manual
                payment tracking, and workout schedules—each behind your gym&apos;s custom
                logo, brand colors, and dedicated portal URL.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  Create Gym Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Owner / Trainer / Admin Login
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Member? Open your gym&apos;s portal
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter your gym&apos;s unique portal slug (for example,{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                    iron-peak
                  </code>
                  ) to sign in to your personal membership &amp; workout portal.
                </p>
                <div className="mt-4">
                  <PortalFinder />
                </div>
                <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  Have an invitation link from your gym? Open that link directly to
                  activate your member account.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Everything a modern gym needs, isolated by tenant
              </h2>
              <p className="mt-2 text-slate-600">
                Built on Next.js, Tailwind CSS, and Supabase PostgreSQL with strict
                Row Level Security across all roles.
              </p>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 transition hover:border-slate-300 hover:bg-white"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-slate-900">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>GymSO — Multi-Tenant Gym Management Platform</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-slate-800">
              Staff &amp; Admin Login
            </Link>
            <Link href="/register" className="hover:text-slate-800">
              Register a Gym
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
