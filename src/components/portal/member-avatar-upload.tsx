"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface MemberAvatarUploadProps {
  userId: string;
  avatarUrl: string | null;
  fullName: string;
}

export function MemberAvatarUpload({
  userId,
  avatarUrl,
  fullName,
}: MemberAvatarUploadProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file?: File) => {
    if (!file) return;
    setError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Profile photos must be 2 MB or smaller.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = `${userId}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("member-avatars")
      .upload(path, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      setError(uploadError.message);
      setBusy(false);
      return;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({ avatar_url: path })
      .eq("id", userId);

    setBusy(false);
    if (profileError) {
      setError(profileError.message);
      return;
    }

    router.refresh();
  };

  return (
    <div className="flex items-center gap-4">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={`${fullName} profile`}
          className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-100"
        />
      ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-xl font-semibold text-slate-500">
          {fullName.slice(0, 1).toUpperCase()}
        </div>
      )}
      <div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {busy ? "Uploading..." : "Update photo"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void upload(file);
            }}
          />
        </label>
        <p className="mt-1 text-xs text-slate-500">PNG, JPEG or WebP · up to 2 MB</p>
        {error ? <p role="alert" className="mt-1 text-xs text-rose-600">{error}</p> : null}
      </div>
    </div>
  );
}
