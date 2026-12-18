"use client";

import { useState, type FormEvent } from "react";
import LiveRoom from "@/app/live/[classId]/live-room";

export default function GuestIntroJoin({ classId, title }: { classId: string; title: string }) {
  const [name, setName] = useState("");
  const [joinedName, setJoinedName] = useState("");
  const [error, setError] = useState("");
  function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) { setError("Please enter at least 2 characters."); return; }
    setError("");
    setJoinedName(clean);
  }
  if (joinedName) return <main className="live-page"><header className="live-topbar"><div className="brand"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></div><div className="live-top-title"><span>FREE INTRODUCTION CLASS</span><strong>{title}</strong></div><a className="live-exit-link" href="/">Exit classroom</a></header><LiveRoom classId={classId} guestName={joinedName} /></main>;
  return <main className="intro-guest-page">
    <section className="intro-guest-card">
      <div className="brand"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></div>
      <p className="eyebrow">FREE LIVE INTRODUCTION</p>
      <h1>{title}</h1>
      <p className="intro-guest-copy">Join our free introduction session to learn about the courses, learning format, marketplace channels and practical skills covered at TROVIO Academy.</p>
      <form onSubmit={join} className="intro-guest-form">
        <label htmlFor="guest-name">Your name</label>
        <input id="guest-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} minLength={2} placeholder="Enter your full name" autoComplete="name" required />
        {error && <p className="auth-message auth-error">{error}</p>}
        <button className="button button-green" type="submit">Join Free Class <span>↗</span></button>
      </form>
      <p className="intro-guest-note">No account or course registration required. Your name is collected only to manage the session attendance and follow-up.</p>
    </section>
  </main>;
}
