"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const started = useRef(false);
  const [message, setMessage] = useState("Verifying your invitation…");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function finishAuth() {
      const url = new URL(window.location.href);
      const next = safeNext(url.searchParams.get("next"));
      const supabase = createClient();
      const code = url.searchParams.get("code");

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else {
          const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
          const accessToken = hash.get("access_token");
          const refreshToken = hash.get("refresh_token");

          if (!accessToken || !refreshToken) {
            throw new Error("This invitation link is invalid or has expired. Ask your administrator to send a new invitation.");
          }

          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        }

        router.replace(next);
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Unable to verify this link. Please request a new invitation.");
      }
    }

    void finishAuth();
  }, [router]);

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link className="auth-brand" href="/">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </Link>
        <div className="eyebrow auth-eyebrow">ACCOUNT ACTIVATION</div>
        <h1>Setting up your account.</h1>
        <p className="auth-subtitle" role="status">{message}</p>
        {message.includes("invalid") || message.includes("expired") || message.includes("Unable") ? (
          <p className="auth-help">Please contact your Academy administrator and ask them to resend the staff invitation.</p>
        ) : null}
      </div>
    </main>
  );
}
