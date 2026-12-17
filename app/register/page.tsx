import { Suspense } from "react";
import AuthForm from "../auth-forms";
export default function RegisterPage(){return <main className="auth-page"><Suspense fallback={<div className="auth-card">Loading…</div>}><AuthForm mode="register"/></Suspense></main>;}