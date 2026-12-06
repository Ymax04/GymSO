import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!hasSupabaseEnv()) {
    return NextResponse.redirect(`${origin}/login?error=missing_env`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const meta = (data.user.user_metadata ?? {}) as Record<string, string | undefined>;

      // Complete pending invitation acceptance if present in metadata
      if (meta.invite_token) {
        const { data: inviteResult } = await supabase.rpc("accept_invitation", {
          p_token: meta.invite_token,
          p_full_name: meta.full_name ?? null,
          p_phone: meta.phone ?? null,
        });

        const row = Array.isArray(inviteResult) ? inviteResult[0] : inviteResult;
        if (row?.gym_slug) {
          if (row.role === "member") {
            return NextResponse.redirect(`${origin}/g/${row.gym_slug}/portal`);
          }
          return NextResponse.redirect(`${origin}/dashboard`);
        }
      }

      // Complete pending gym owner creation if present in metadata
      if (meta.signup_type === "gym_owner" && meta.gym_name && meta.gym_slug) {
        const { data: gymResult } = await supabase.rpc("create_gym_for_owner", {
          p_gym_name: meta.gym_name,
          p_gym_slug: meta.gym_slug,
          p_owner_name: meta.full_name ?? data.user.email ?? "Gym Owner",
          p_phone: meta.phone ?? null,
        });
        if (gymResult) {
          return NextResponse.redirect(`${origin}/dashboard`);
        }
      }

      if (next && next.startsWith("/")) {
        return NextResponse.redirect(`${origin}${next}`);
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, gym_id, gyms(slug)")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile?.role === "super_admin") {
        return NextResponse.redirect(`${origin}/admin`);
      }
      if (profile?.role === "member") {
        const gymObj = Array.isArray(profile.gyms) ? profile.gyms[0] : profile.gyms;
        if (gymObj?.slug) {
          return NextResponse.redirect(`${origin}/g/${gymObj.slug}/portal`);
        }
      }
      if (profile?.role === "gym_owner" && !profile.gym_id) {
        return NextResponse.redirect(`${origin}/onboarding`);
      }
      return NextResponse.redirect(`${origin}/dashboard`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
