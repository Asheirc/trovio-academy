"use client";

import { useEffect, useState } from "react";
import { LiveKitRoom, VideoConference, useLocalParticipant, useParticipants } from "@livekit/components-react";
import { Track } from "livekit-client";

type Credentials = { serverUrl: string; participantToken: string; isTeacher: boolean };

function ClassroomControls({ classId, isTeacher }: { classId: string; isTeacher: boolean }) {
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();
  const participants = useParticipants();
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [isTeacher, setIsTeacher] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/livekit/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId }),
    }).then((response) => response.json()).then((data) => {
      if (active) setIsTeacher(Boolean(data.isTeacher));
    }).catch(() => {});
    return () => { active = false; };
  }, [classId]);

  async function toggleCamera() {
    setBusy("self-camera");
    setNotice("");
    try { await localParticipant.setCameraEnabled(!isCameraEnabled); }
    catch { setNotice("Could not change your camera. Check browser permissions."); }
    finally { setBusy(""); }
  }

  async function toggleMicrophone() {
    setBusy("self-mic");
    setNotice("");
    try { await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled); }
    catch { setNotice("Could not change your microphone. Check browser permissions."); }
    finally { setBusy(""); }
  }

  async function muteTrack(identity: string, trackSid: string, label: string) {
    const key = identity + trackSid;
    setBusy(key);
    setNotice("");
    try {
      const response = await fetch("/api/livekit/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, action: "mute_track", identity, trackSid }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to mute participant.");
      setNotice(label + " muted.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to mute participant.");
    } finally { setBusy(""); }
  }

  async function muteAllAudio() {
    setBusy("all-audio");
    setNotice("");
    try {
      const response = await fetch("/api/livekit/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, action: "mute_all_audio" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to mute all microphones.");
      setNotice("All student microphones have been muted.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to mute all microphones.");
    } finally { setBusy(""); }
  }

  const remoteParticipants = participants.filter((participant) => participant.identity !== localParticipant.identity);

  return (
    <section className="lk-class-controls" aria-label="Classroom audio and video controls">
      <div className="lk-self-controls">
        <div>
          <strong>Your devices</strong>
          <span>Control your own camera and microphone.</span>
        </div>
        <div className="lk-control-actions">
          <button type="button" onClick={toggleCamera} disabled={!!busy}>
            {isCameraEnabled ? "Turn camera off" : "Turn camera on"}
          </button>
          <button type="button" onClick={toggleMicrophone} disabled={!!busy}>
            {isMicrophoneEnabled ? "Mute my mic" : "Unmute my mic"}
          </button>
        </div>
      </div>

      {isTeacher && (
        <div className="lk-teacher-controls">
          <div className="lk-teacher-heading">
            <div><strong>Tutor controls</strong><span>Mute a student's camera or microphone, or mute all student microphones.</span></div>
            <button type="button" className="lk-mute-all" onClick={muteAllAudio} disabled={!!busy}>
              {busy === "all-audio" ? "Muting…" : "Mute all student mics"}
            </button>
          </div>
          {remoteParticipants.length === 0 ? <p className="lk-no-students">No other participants have joined yet.</p> : (
            <div className="lk-participant-list">
              {remoteParticipants.map((participant) => {
                const publications = Array.from(participant.trackPublications.values());
                const camera = publications.find((publication) => publication.source === Track.Source.Camera);
                const microphone = publications.find((publication) => publication.source === Track.Source.Microphone);
                return (
                  <div className="lk-participant-row" key={participant.identity}>
                    <div><strong>{participant.name || participant.identity}</strong><span>{participant.isSpeaking ? "Speaking" : "In classroom"}</span></div>
                    <div className="lk-control-actions">
                      {camera && !camera.isMuted && <button type="button" onClick={() => muteTrack(participant.identity, camera.trackSid, (participant.name || "Student") + "'s camera")} disabled={!!busy}>Turn camera off</button>}
                      {microphone && !microphone.isMuted && <button type="button" onClick={() => muteTrack(participant.identity, microphone.trackSid, (participant.name || "Student") + "'s microphone")} disabled={!!busy}>Mute mic</button>}
                      {(!camera || camera.isMuted) && (!microphone || microphone.isMuted) && <span className="lk-muted-label">Camera / mic muted</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {notice && <p className="lk-control-notice" role="status">{notice}</p>}
    </section>
  );
}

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
      <ClassroomControls classId={classId} isTeacher={credentials.isTeacher} />
      <VideoConference />
    </LiveKitRoom>
  </div>;
}
