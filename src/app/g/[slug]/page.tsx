import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getAuthContext } from "@/lib/auth";
import { signOutAction } from "@/lib/actions/auth-actions";
import { BrandLogo } from "@/components/ui/brand-logo";
import { GymPortalLogin } from "@/components/portal/gym-portal-login";
import type { PublicGymBranding } from "@/types/database";

const PORTAL_ERRORS: Record<string, string> = {
  account_disabled: "Your account has been deactivated by the gym.",
  wrong_gym: "Your signed-in account belongs to a different gym.",
  member_not_linked: "No member profile is linked to this account yet.",
};

export default async function GymPortalEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ next?: string; error?: string; invite?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;

  if (query.invite) {
    redirect(`/g/${slug}/register?invite=${encodeURIComponent(query.invite)}`);
  }

  if (!hasSupabaseEnv()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">Supabase Not Configured</h1>
          <p className="mt-2 text-sm text-slate-600">
            Configure environment variables to load gym portals.
          </p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: gymRows } = await supabase.rpc("get_public_gym_branding", {
    p_slug: slug.toLowerCase(),
  });
  const gym = (Array.isArray(gymRows) ? gymRows[0] : gymRows) as
    | PublicGymBranding
    | undefined;

  if (!gym) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Gym Portal Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            No gym exists at <code className="font-mono text-xs">/g/{slug}</code>.
            Check the link from your gym owner.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Back to GymSO
          </Link>
        </div>
      </div>
    );
  }

  if (!gym.is_active) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{gym.name}</h1>
          <p className="mt-2 text-sm text-slate-600">
            This gym portal is currently unavailable. Please contact your gym directly.
          </p>
        </div>
      </div>
    );
  }

  const ctx = await getAuthContext();
  if (ctx?.gym?.slug === gym.slug) {
    if (ctx.profile.role === "member") {
      redirect(`/g/${gym.slug}/portal`);
    }
    redirect("/dashboard");
  }

  const wrongGymSignedIn = Boolean(ctx && ctx.gym?.slug !== gym.slug);
  const initialError = query.error ? PORTAL_ERRORS[query.error] ?? query.error : undefined;

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div
          className="px-6 py-6 text-white"
          style={{ backgroundColor: gym.primary_color }}
        >
          <div className="flex items-center gap-3">
            {gym.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={gym.logo_url}
                alt={`${gym.name} logo`}
                className="h-12 w-12 rounded-xl border border-white/20 bg-white object-cover"
              />
            ) : (
              <BrandLogo name="" primaryColor={gym.secondary_color} size="lg" />
            )}
            <div>
              <h1 className="text-xl font-bold">{gym.name}</h1>
              <p className="text-xs opacity-80">Member Portal</p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {wrongGymSignedIn ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                You are currently signed in as <strong>{ctx?.email}</strong> under a
                different workspace. Sign out to access <strong>{gym.name}</strong>.
              </div>
              <form action={signOutAction.bind(null, `/g/${gym.slug}`)}>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Sign out &amp; switch account
                </button>
              </form>
            </div>
          ) : (
            <>
              <h2 className="text-base font-semibold text-slate-900">
                Sign in to your account
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                View your membership validity, check-in history, and assigned workouts.
              </p>

              <div className="mt-5">
                <GymPortalLogin
                  gym={gym}
                  nextPath={query.next}
                  initialError={initialError}
                />
              </div>

              <p className="mt-5 text-center text-xs text-slate-500">
                Need an account? Use the unique invitation link sent by {gym.name}.
              </p>
            </>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">Powered by GymSO</p>
    </div>
  );
}
