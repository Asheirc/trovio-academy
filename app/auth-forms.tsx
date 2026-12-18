"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
type Mode = "login" | "register" | "staffRegister" | "forgot" | "reset";
const content = {
 login:{eyebrow:"WELCOME BACK",title:"Continue learning.",desc:"Sign in to pick up where you left off.",button:"Log in"},
 register:{eyebrow:"START YOUR JOURNEY",title:"Create your account.",desc:"Join TROVIO Academy and build skills that move you forward.",button:"Create account"},
 staffRegister:{eyebrow:"STAFF APPLICATION",title:"Apply to join our team.",desc:"Create your staff account. Your access will begin only after an administrator approves your application.",button:"Submit staff application"},
 forgot:{eyebrow:"ACCOUNT RECOVERY",title:"Reset your password.",desc:"We’ll email you a secure link to choose a new password.",button:"Send reset link"},
 reset:{eyebrow:"NEW PASSWORD",title:"Choose a new password.",desc:"Use at least 8 characters for your new password.",button:"Update password"}
};
export default function AuthForm({mode}:{mode:Mode}) {
 const router=useRouter(); const searchParams=useSearchParams(); const rawCourseId=searchParams.get("courseId") || ""; const courseId=/^[0-9a-f-]{36}$/i.test(rawCourseId)?rawCourseId:""; const nextPath=courseId?`/enroll/${courseId}`:"/dashboard"; const supabase=createClient();
 const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
 async function loginAsAdmin() {
  setError(""); setNotice("");
  if (!email.trim() || !password) { setError("Enter your admin email and password first."); return; }
  setBusy(true);
  try {
   const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
   if (error) throw error;
   const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
   if (profileError || profile?.role !== "admin") {
    await supabase.auth.signOut();
    throw new Error("This account does not have administrator access. Please use Student Login.");
   }
   router.replace("/admin"); router.refresh();
  } catch(err) { setError(err instanceof Error ? err.message : "Admin login failed. Please try again."); }
  finally { setBusy(false); }
 }
 async function submit(e:FormEvent<HTMLFormElement>) {
  e.preventDefault(); setBusy(true); setError(""); setNotice("");
  try {
   if(mode==="register") {
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim()},emailRedirectTo:`${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`}});
    if(error) throw error;
    if(data.session){router.replace(nextPath);router.refresh();} else setNotice("Account created. Please check your email and confirm your address before logging in.");
   } else if(mode==="staffRegister") {
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim(),account_type:"staff"},emailRedirectTo:`${window.location.origin}/auth/callback?next=/staff`}});
    if(error) throw error;
    if(data.session){router.replace("/staff");router.refresh();} else setNotice("Staff application submitted. Please verify your email. Your account will remain pending until an administrator approves it.");
   } else if(mode==="login") {
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password}); if(error) throw error;
    router.replace("/dashboard");router.refresh();
   } else if(mode==="forgot") {
    const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:`${window.location.origin}/auth/callback?next=/reset-password`}); if(error) throw error;
    setNotice("If an account exists for this email, a password reset link has been sent.");
   } else {
    const {error}=await supabase.auth.updateUser({password}); if(error) throw error;
    setNotice("Password updated. You can now log in."); window.setTimeout(()=>router.replace("/login"),1200);
   }
  } catch(err) {setError(err instanceof Error?err.message:"Something went wrong. Please try again.");}
  finally {setBusy(false);}
 }
 const c=content[mode];
 return <div className="auth-card">
  <Link className="auth-brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
  <div className="eyebrow auth-eyebrow">{c.eyebrow}</div><h1>{c.title}</h1><p className="auth-subtitle">{c.desc}</p>
  <form className="auth-form" onSubmit={submit}>
   {["register","staffRegister"].includes(mode)&&<label>Full name<input autoComplete="name" required value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name"/></label>}
   {mode!=="reset"&&<label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>}
   {["login","register","staffRegister","reset"].includes(mode)&&<label>{mode==="reset"?"New password":"Password"}<input type="password" autoComplete={mode==="login"?"current-password":"new-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>}
   {error&&<p className="auth-message auth-error" role="alert">{error}</p>}{notice&&<p className="auth-message auth-success" role="status">{notice}</p>}
   <button className="button button-green auth-submit" type="submit" disabled={busy}>{busy?"Please wait…":c.button}<span>↗</span></button>
   {mode==="login"&&<button className="button auth-submit" type="button" onClick={loginAsAdmin} disabled={busy} style={{marginTop:12,background:"#263c32",color:"#fff",border:"1px solid #263c32"}}>{busy?"Please wait…":"Login as Admin"} <span>↗</span></button>}
  </form>
  {mode==="login"&&<p className="auth-help"><Link href="/forgot-password">Forgot password?</Link></p>}
  <div className="auth-switch">{mode==="login"?<>New to TROVIO Academy? <Link href={courseId?`/register?courseId=${courseId}`:"/register"}>Create a student account</Link><br/>Want to join our team? <Link href="/staff-register">Apply for staff access</Link></>:mode==="register"||mode==="staffRegister"?<>Already have an account? <Link href="/login">Log in</Link></>:mode==="forgot"?<>Remembered your password? <Link href="/login">Log in</Link></>:<>Back to <Link href="/login">login</Link></>}</div>
  <Link className="auth-back" href="/">← Back to home</Link>
 </div>;
}
