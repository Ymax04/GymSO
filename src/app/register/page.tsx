import Link from "next/link";
import { redirect } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { RegisterGymForm } from "@/components/auth/register-gym-form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const ctx = await getAuthContext();
  if (ctx) {
    if (ctx.profile.role === "super_admin") redirect("/admin");
    if (ctx.profile.role === "member" && ctx.gym) {
      redirect(`/g/${ctx.gym.slug}/portal`);
    }
    if (ctx.profile.gym_id) redirect("/dashboard");
    redirect("/onboarding");
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Dumbbell className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            GymSO
          </span>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Launch your gym on GymSO</h1>
          <p className="mt-1 text-sm text-slate-500">
            Set up your gym profile and get your own white-label member portal URL.
          </p>

          <div className="mt-6">
            <RegisterGymForm />
          </div>
        </div>
      </div>
    </div>
  );
}
