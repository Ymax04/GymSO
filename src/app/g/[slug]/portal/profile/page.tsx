import { createClient } from "@/lib/supabase/server";
import { requireMemberPortalContext } from "@/lib/auth";
import { formatCurrency, formatDate, getMemberEffectiveStatus } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";
import { MemberAvatarUpload } from "@/components/portal/member-avatar-upload";
import type { PaymentRecord } from "@/types/database";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { ctx, gym, member } = await requireMemberPortalContext(slug);
  const supabase = await createClient();

  const { data: payments } = await supabase
    .from("payments")
    .select("*, membership_plan:membership_plans(id, name)")
    .eq("gym_id", gym.id)
    .eq("member_id", member.id)
    .order("payment_date", { ascending: false });

  const { data: avatar } = member.user_id && ctx.profile.avatar_url
    ? await supabase.storage
        .from("member-avatars")
        .createSignedUrl(ctx.profile.avatar_url, 3600)
    : { data: null };

  const effStatus = getMemberEffectiveStatus(member);
  const paymentRows = (payments ?? []) as PaymentRecord[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Profile &amp; Membership
        </h1>
        <p className="text-sm text-slate-500">
          Your membership details and payment history at {gym.name}.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="text-base font-semibold text-slate-900">Profile Photo</h2>
        <div className="mt-4">
          <MemberAvatarUpload
            userId={ctx.userId}
            avatarUrl={avatar?.signedUrl ?? null}
            fullName={member.full_name}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">Personal Details</h2>
          <dl className="mt-4 min-w-0 space-y-3 text-sm">
            <div className="flex min-w-0 justify-between gap-3 border-b border-slate-100 pb-2.5">
              <dt className="shrink-0 text-slate-500">Full Name</dt>
              <dd className="min-w-0 break-words text-right font-medium text-slate-900">
                {member.full_name}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3 border-b border-slate-100 pb-2.5">
              <dt className="shrink-0 text-slate-500">Email</dt>
              <dd className="min-w-0 break-all text-right font-medium text-slate-900">
                {member.email}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3">
              <dt className="shrink-0 text-slate-500">Phone</dt>
              <dd className="min-w-0 break-words text-right font-medium text-slate-900">
                {member.phone || "—"}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3">
              <dt className="shrink-0 text-slate-500">Assigned Trainer</dt>
              <dd className="min-w-0 break-words text-right font-medium text-slate-900">
                {member.assigned_trainer?.full_name ?? "Not assigned"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            Membership Validity
          </h2>
          <dl className="mt-4 min-w-0 space-y-3 text-sm">
            <div className="flex min-w-0 justify-between gap-3 border-b border-slate-100 pb-2.5">
              <dt className="shrink-0 text-slate-500">Plan</dt>
              <dd className="min-w-0 break-words text-right font-medium text-slate-900">
                {member.membership_plan?.name ?? "No plan assigned"}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3 border-b border-slate-100 pb-2.5">
              <dt className="shrink-0 text-slate-500">Status</dt>
              <dd>
                <StatusBadge value={effStatus} />
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3 border-b border-slate-100 pb-2.5">
              <dt className="shrink-0 text-slate-500">Joining Date</dt>
              <dd className="min-w-0 break-words text-right font-medium text-slate-900">
                {formatDate(member.joining_date)}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3 border-b border-slate-100 pb-2.5">
              <dt className="shrink-0 text-slate-500">Expiry Date</dt>
              <dd className="min-w-0 break-words text-right font-medium text-slate-900">
                {formatDate(member.expiry_date)}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-3">
              <dt className="shrink-0 text-slate-500">Payment Status</dt>
              <dd>
                <StatusBadge value={member.payment_status} />
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Personal Payment History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Payment History</h2>
        </div>
        {paymentRows.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            No payment records found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentRows.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5 text-slate-700">
                      {formatDate(p.payment_date)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {p.membership_plan?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 capitalize text-slate-600">
                      {p.payment_method.replace("_", " ")}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={p.payment_status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {p.reference_note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
