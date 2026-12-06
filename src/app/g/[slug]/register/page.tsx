import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { BrandLogo } from "@/components/ui/brand-logo";
import { InviteRegisterForm } from "@/components/portal/invite-register-form";
import type { InvitationPreview } from "@/types/database";

export default async function GymInviteRegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  const { slug } = await params;
  const { invite: token } = await searchParams;

  if (!hasSupabaseEnv() || !token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Invitation Link Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Please open the unique invitation link provided by your gym owner.
          </p>
          <Link
            href={`/g/${slug}`}
            className="mt-6 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Go to Gym Login
          </Link>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invitation_preview", {
    p_token: token,
  });
  const preview = (Array.isArray(data) ? data[0] : data) as
    | InvitationPreview
    | undefined;

  if (!preview || preview.gym_slug !== slug.toLowerCase()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Invalid Invitation</h1>
          <p className="mt-2 text-sm text-slate-600">
            This invitation link is invalid or does not match this gym portal.
          </p>
          <Link
            href={`/g/${slug}`}
            className="mt-6 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Go to Gym Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div
          className="px-6 py-6 text-white"
          style={{ backgroundColor: preview.primary_color }}
        >
          <div className="flex items-center gap-3">
            {preview.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview.logo_url}
                alt={`${preview.gym_name} logo`}
                className="h-12 w-12 rounded-xl border border-white/20 bg-white object-cover"
              />
            ) : (
              <BrandLogo name="" primaryColor={preview.secondary_color} size="lg" />
            )}
            <div>
              <h1 className="text-xl font-bold">{preview.gym_name}</h1>
              <p className="text-xs capitalize opacity-80">
                {preview.role} Portal Invitation
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {preview.status !== "pending" ? (
            <div className="space-y-4 text-center">
              <h2 className="text-lg font-semibold text-slate-900">
                Invitation {preview.status}
              </h2>
              <p className="text-sm text-slate-600">
                {preview.status === "accepted"
                  ? "This invitation has already been accepted. Sign in below."
                  : "This invitation is no longer valid. Ask your gym owner for a fresh link."}
              </p>
              <Link
                href={`/g/${preview.gym_slug}`}
                className="inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Go to {preview.gym_name} Login
              </Link>
            </div>
          ) : (
            <InviteRegisterForm preview={preview} token={token} />
          )}
        </div>
      </div>
    </div>
  );
}
