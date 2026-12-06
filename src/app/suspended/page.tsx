import { ShieldAlert } from "lucide-react";
import { signOutAction } from "@/lib/actions/auth-actions";

export default function SuspendedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Gym Account Unavailable
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          This gym&apos;s subscription is currently suspended or inactive. Please contact
          your gym owner or GymSO support for assistance.
        </p>
        <form action={signOutAction.bind(null, "/login")} className="mt-6">
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
