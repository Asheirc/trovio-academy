import { Suspense } from "react";
import AuthForm from "../auth-forms";
export default function ForgotPasswordPage(){return <main className="auth-page"><Suspense fallback={<div className="auth-card">Loading…</div>}><AuthForm mode="forgot"/></Suspense></main>;}