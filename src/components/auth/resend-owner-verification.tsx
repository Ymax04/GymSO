"use client";

import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ResendOwnerVerification({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const resend = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setMessage("Enter your owner email address first.");
      return;
    }

    setBusy(true);
    setMessage("");
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: cleanEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setBusy(false);

    if (error) {
      const rateLimited =
        error.status === 429 ||
        /rate.?limit|too many|emails per hour/i.test(error.message);
      setMessage(
        rateLimited
          ? "Email delivery is temporarily limited to 2 messages per hour. Please wait before requesting another link."
          : error.message
      );
      return;
    }

    setMessage("If this owner account needs verification, a fresh link has been sent. Check your inbox and spam folder.");
  };

  return (
    <div className="space-y-2 text-center">
      <button
        type="button"
        disabled={busy}
        onClick={resend}
        className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailCheck className="h-4 w-4" />}
        {busy ? "Sending..." : "Resend owner verification email"}
      </button>
      {message ? (
        <p role="status" className="text-xs text-slate-600">{message}</p>
      ) : null}
    </div>
  );
}
