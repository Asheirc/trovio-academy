"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

export default function LogoutButton({className = "button button-dark"}: {className?: string}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }
  return <button type="button" className={className} onClick={logout} disabled={busy}>
    <span aria-hidden="true">⇥</span>
    {busy ? "Signing out…" : "Logout"}
  </button>;
}
