"use client";
import {useState} from "react";import {useRouter} from "next/navigation";import {createClient} from "@/lib/supabase/client";
export default function LogoutButton(){const router=useRouter();const [busy,setBusy]=useState(false);async function logout(){setBusy(true);const supabase=createClient();await supabase.auth.signOut();router.replace("/login");router.refresh();}
return <button className="button button-dark" onClick={logout} disabled={busy}>{busy?"Signing out…":"Log out"} <span>↗</span></button>;}