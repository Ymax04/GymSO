import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { signOutAction } from "@/lib/actions/auth-actions";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const ctx = await getAuthContext();
  if (ctx?.profile.role === "super_admin") redirect("/admin");
  if (ctx?.profile.role === "member" && ctx.gym) redirect(`/g/${ctx.gym.slug}/portal`);
  if (ctx?.profile.gym_id) redirect("/dashboard");

  const defaultName =
    (user.user_metadata?.full_name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Gym Owner";

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Complete your gym setup</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create your gym workspace to access your owner dashboard.
        </p>

        <div className="mt-6">
          <OnboardingForm defaultName={defaultName} />
        </div>

        <form action={signOutAction.bind(null, "/login")} className="mt-4 text-center">
          <button type="submit" className="text-xs text-slate-500 hover:text-slate-800">
            Sign out and use another account
          </button>
        </form>
      </div>
    </div>
  );
}
