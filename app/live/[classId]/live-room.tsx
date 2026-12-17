"use client";

import { useEffect, useState } from "react";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";

type Credentials = { serverUrl: string; participantToken: string };

export default function LiveRoom({ classId }: { classId: string }) {
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [left, setLeft] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/livekit/token", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId }),
    }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not join this class.");
      return data as Credentials;
    }).then((data) => { if (active) setCredentials(data); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not join this class.");
      }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId]);

  if (loading) return <div className="live-state"><span className="live-spinner" /><h2>Preparing your classroom…</h2><p>Checking your access and connecting securely.</p></div>;
  if (error) return <div className="live-state"><span className="live-state-icon">!</span><h2>Unable to join</h2><p>{error}</p><a className="live-back-link" href="/dashboard/live-classes">Back to live classes</a></div>;
  if (left) return <div className="live-state"><span className="live-state-icon">✓</span><h2>You left the classroom</h2><p>You can return to the live classes page.</p><a className="live-back-link" href="/dashboard/live-classes">Back to live classes</a></div>;
  if (!credentials) return null;

  return <div className="live-room-shell">
    <LiveKitRoom token={credentials.participantToken} serverUrl={credentials.serverUrl} connect={true}
      audio={true} video={true} onDisconnected={() => setLeft(true)} data-lk-theme="default"
      style={{ height: "calc(100vh - 72px)" }}>
      <VideoConference />
    </LiveKitRoom>
  </div>;
}
