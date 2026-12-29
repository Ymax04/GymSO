"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  createStaffInvitationAction,
  revokeInvitationAction,
  updateGymLogoUrlAction,
  updateGymSettingsAction,
} from "@/lib/actions/gym-actions";
import { slugifyGymName } from "@/lib/utils";
import { BrandLogo } from "@/components/ui/brand-logo";
import { StatusBadge } from "@/components/ui/badge";
import type { Gym, MemberInvitation, Profile } from "@/types/database";

interface SettingsManagerProps {
  gym: Gym;
  staff: Profile[];
  trainerInvites: MemberInvitation[];
}

export function SettingsManager({
  gym,
  staff,
  trainerInvites,
}: SettingsManagerProps) {
  const router = useRouter();
  const [name, setName] = useState(gym.name);
  const [slug, setSlug] = useState(gym.slug);
  const [email, setEmail] = useState(gym.email ?? "");
  const [phone, setPhone] = useState(gym.phone ?? "");
  const [address, setAddress] = useState(gym.address ?? "");
  const [timeZone, setTimeZone] = useState(gym.time_zone || "UTC");
  const [primaryColor, setPrimaryColor] = useState(gym.primary_color);
  const [secondaryColor, setSecondaryColor] = useState(gym.secondary_color);
  const [accentColor, setAccentColor] = useState(gym.accent_color);
  const [logoUrl, setLogoUrl] = useState<string | null>(gym.logo_url);

  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const [copiedPortal, setCopiedPortal] = useState(false);

  // Trainer invite
  const [trainerEmail, setTrainerEmail] = useState("");
  const [trainerName, setTrainerName] = useState("");
  const [invitingTrainer, setInvitingTrainer] = useState(false);
  const [latestInviteUrl, setLatestInviteUrl] = useState("");
  const [trainerError, setTrainerError] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);

  const portalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/g/${slug}`
      : `/g/${slug}`;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError("");
    setSettingsMsg("");
    setSavingSettings(true);

    const res = await updateGymSettingsAction({
      name,
      slug,
      email,
      phone,
      address,
      time_zone: timeZone,
      primary_color: primaryColor,
      secondary_color: secondaryColor,
      accent_color: accentColor,
    });

    setSavingSettings(false);
    if (!res.ok) {
      setSettingsError(res.error ?? "Failed to update settings.");
      return;
    }
    setSettingsMsg("Gym profile & branding saved.");
    router.refresh();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setSettingsError("Logo must be smaller than 2 MB.");
      return;
    }

    setSettingsError("");
    setSettingsMsg("");
    setUploadingLogo(true);

    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${gym.id}/logo-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("gym-logos")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setSettingsError(uploadError.message);
        setUploadingLogo(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("gym-logos")
        .getPublicUrl(filePath);

      const nextUrl = publicUrlData.publicUrl;
      const saveRes = await updateGymLogoUrlAction(nextUrl);
      if (!saveRes.ok) {
        setSettingsError(saveRes.error ?? "Uploaded logo, but failed to save URL.");
      } else {
        setLogoUrl(nextUrl);
        setSettingsMsg("Logo updated successfully.");
        router.refresh();
      }
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setUploadingLogo(true);
    const res = await updateGymLogoUrlAction(null);
    setUploadingLogo(false);
    if (res.ok) {
      setLogoUrl(null);
      setSettingsMsg("Logo removed.");
      router.refresh();
    }
  };

  const handleInviteTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrainerError("");
    setLatestInviteUrl("");
    setInvitingTrainer(true);

    const res = await createStaffInvitationAction({
      email: trainerEmail,
      full_name: trainerName,
    });
    setInvitingTrainer(false);

    if (!res.ok || !res.data) {
      setTrainerError(res.error ?? "Failed to create trainer invite.");
      return;
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    setLatestInviteUrl(`${origin}/g/${slug}/register?invite=${res.data.token}`);
    setTrainerEmail("");
    setTrainerName("");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Gym Profile, Branding &amp; Staff
        </h1>
        <p className="text-sm text-slate-500">
          Customize your white-label portal appearance, logo, unique URL, and trainer access.
        </p>
      </div>

      {/* Unique Portal URL Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Your Unique Member Portal URL
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
            {portalUrl}
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(portalUrl);
            setCopiedPortal(true);
            setTimeout(() => setCopiedPortal(false), 2000);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          {copiedPortal ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copiedPortal ? "Copied!" : "Copy Portal URL"}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Gym Settings + Brand Colors */}
        <form
          onSubmit={handleSaveSettings}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Profile &amp; Brand Colors
          </h2>

          {settingsError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {settingsError}
            </div>
          ) : null}
          {settingsMsg ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
              {settingsMsg}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Gym Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Portal Slug</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(slugifyGymName(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Contact Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Gym Timezone
              </label>
              <input
                type="text"
                required
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                placeholder="America/New_York"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
              <p className="mt-1 text-xs text-slate-500">
                Use an IANA timezone such as Asia/Kolkata or America/Chicago. Weekly statements use this timezone.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Brand Colors</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              {[
                { label: "Primary", value: primaryColor, setter: setPrimaryColor },
                { label: "Secondary", value: secondaryColor, setter: setSecondaryColor },
                { label: "Accent", value: accentColor, setter: setAccentColor },
              ].map((item) => (
                <div key={item.label}>
                  <label className="block text-xs font-medium text-slate-600">
                    {item.label}
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={item.value}
                      onChange={(e) => item.setter(e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      value={item.value}
                      onChange={(e) => item.setter(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs uppercase outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: secondaryColor }}
            >
              {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Branding &amp; Profile
            </button>
          </div>
        </form>

        {/* Logo Upload & Live White-Label Preview */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-base font-semibold text-slate-900">Gym Logo</h2>
            <p className="mt-1 text-xs text-slate-500">
              PNG, JPG, WebP, or SVG up to 2 MB. Shown on your dashboard and member portal.
            </p>

            <div className="mt-4 flex items-center gap-4">
              <BrandLogo
                name={name || gym.name}
                logoUrl={logoUrl}
                primaryColor={primaryColor}
                size="lg"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                {uploadingLogo ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploadingLogo ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>

              {logoUrl ? (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              ) : null}
            </div>
          </div>

          {/* Live Portal Preview */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div
              className="px-5 py-4 text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <p className="text-[11px] uppercase tracking-wider opacity-80">
                Live White-Label Preview
              </p>
              <p className="mt-1 text-lg font-bold">{name || "Your Gym"}</p>
            </div>
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Membership</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  Active
                </span>
              </div>
              <div
                className="rounded-xl px-4 py-2 text-center text-xs font-semibold text-white"
                style={{ backgroundColor: secondaryColor }}
              >
                Mark Workout Completed
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Staff & Trainer Invitations */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleInviteTrainer}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">Invite a Trainer</h2>
          </div>
          <p className="text-xs text-slate-500">
            Trainers can manage daily attendance and create/assign member workout plans.
          </p>

          {trainerError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {trainerError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Trainer Name
            </label>
            <input
              type="text"
              value={trainerName}
              onChange={(e) => setTrainerName(e.target.value)}
              placeholder="Coach Sam"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Trainer Email
            </label>
            <input
              type="email"
              required
              value={trainerEmail}
              onChange={(e) => setTrainerEmail(e.target.value)}
              placeholder="sam@yourgym.com"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={invitingTrainer}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {invitingTrainer ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}
            Generate Trainer Invite Link
          </button>

          {latestInviteUrl ? (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs font-semibold text-emerald-800">
                Share this link with the trainer:
              </p>
              <p className="font-mono text-[11px] break-all text-emerald-900">
                {latestInviteUrl}
              </p>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(latestInviteUrl);
                  setCopiedInvite(true);
                  setTimeout(() => setCopiedInvite(false), 2000);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white"
              >
                {copiedInvite ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedInvite ? "Copied" : "Copy Link"}
              </button>
            </div>
          ) : null}
        </form>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900">
            Team &amp; Pending Trainer Invites
          </h2>

          <div className="divide-y divide-slate-100">
            {staff.map((person) => (
              <div
                key={person.id}
                className="flex items-center justify-between py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{person.full_name}</p>
                  <p className="text-xs text-slate-500">{person.email}</p>
                </div>
                <StatusBadge
                  value={person.is_active ? "active" : "inactive"}
                  label={person.role === "gym_owner" ? "Owner" : "Trainer"}
                />
              </div>
            ))}
          </div>

          {trainerInvites.length > 0 ? (
            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Trainer Invitations
              </p>
              <div className="space-y-2">
                {trainerInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{inv.email}</span>
                      <span className="ml-2">
                        <StatusBadge value={inv.status} />
                      </span>
                    </div>
                    {inv.status === "pending" ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await revokeInvitationAction(inv.id);
                          router.refresh();
                        }}
                        className="text-rose-600 hover:underline"
                      >
                        Revoke
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
