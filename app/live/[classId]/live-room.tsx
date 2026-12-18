"use client";

import { useEffect, useRef, useState } from "react";
import { LiveKitRoom, VideoConference, useLocalParticipant, useParticipants, useRoomContext } from "@livekit/components-react";
import { RoomEvent, Track } from "livekit-client";

type Credentials = { serverUrl: string; participantToken: string; isTeacher: boolean; roomName: string };
type BreakoutGroup = { id: string; group_number: number; room_name: string; live_class_breakout_members?: { participant_identity: string; participant_name: string }[] };
const REACTIONS = ["👍", "❤️", "😂", "👏", "🎉", "🤔", "🔥", "🙌"];

function LiveReactions() {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const [visible, setVisible] = useState<{ id: string; emoji: string; name: string }[]>([]);
  useEffect(() => {
    const onData = (payload: Uint8Array, participant?: { name?: string; identity: string }) => {
      try {
        const message = JSON.parse(new TextDecoder().decode(payload));
        if (message?.type !== "trovio-reaction" || !REACTIONS.includes(message.emoji)) return;
        const id = crypto.randomUUID();
        setVisible((items) => [...items.slice(-5), { id, emoji: message.emoji, name: participant?.name || "Participant" }]);
        window.setTimeout(() => setVisible((items) => items.filter((item) => item.id !== id)), 3200);
      } catch { /* Ignore unrelated room data packets. */ }
    };
    room.on(RoomEvent.DataReceived, onData);
    return () => { room.off(RoomEvent.DataReceived, onData); };
  }, [room]);

  async function sendReaction(emoji: string) {
    const payload = new TextEncoder().encode(JSON.stringify({ type: "trovio-reaction", emoji }));
    await localParticipant.publishData(payload, { reliable: true, topic: "trovio-reactions" });
  }

  return <>
    <div className="lk-reaction-bar" aria-label="Send a live reaction">
      <span>React</span>
      {REACTIONS.map((emoji) => <button type="button" key={emoji} title={"Send " + emoji} onClick={() => void sendReaction(emoji)}>{emoji}</button>)}
    </div>
    <div className="lk-reaction-floats" aria-live="polite">
      {visible.map((item) => <div className="lk-reaction-float" key={item.id}><strong>{item.emoji}</strong><span>{item.name}</span></div>)}
    </div>
  </>;
}

function ClassroomControls({ classId, isTeacher, onRefreshRoom }: { classId: string; isTeacher: boolean; onRefreshRoom: (roomName?: string) => Promise<void> }) {
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();
  const participants = useParticipants();
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [groupSize, setGroupSize] = useState("4");
  const [groups, setGroups] = useState<BreakoutGroup[]>([]);
  const [currentGroup, setCurrentGroup] = useState<BreakoutGroup | null>(null);

  async function loadBreakouts() {
    const response = await fetch("/api/livekit/breakout?classId=" + encodeURIComponent(classId), { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setGroups(data.groups || []);
    const relation = data.membership?.live_class_breakout_groups;
    setCurrentGroup(Array.isArray(relation) ? relation[0] || null : relation || null);
  }

  useEffect(() => { void loadBreakouts(); }, [classId]);

  async function breakoutAction(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action);
    setNotice("");
    try {
      const response = await fetch("/api/livekit/breakout?classId=" + encodeURIComponent(classId), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not manage breakout groups.");
      await loadBreakouts();
      if (action === "join_group" || action === "return_main") {
        await onRefreshRoom(action === "join_group" ? currentGroup?.room_name : undefined);
      }
      if (action === "create_groups") setNotice("Breakout groups created. Students are being moved into their groups.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not manage breakout groups.");
    } finally { setBusy(""); }
  }

  async function toggleCamera() {
    setBusy("self-camera"); setNotice("");
    try { await localParticipant.setCameraEnabled(!isCameraEnabled); }
    catch { setNotice("Could not change your camera. Check browser permissions."); }
    finally { setBusy(""); }
  }
  async function toggleMicrophone() {
    setBusy("self-mic"); setNotice("");
    try { await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled); }
    catch { setNotice("Could not change your microphone. Check browser permissions."); }
    finally { setBusy(""); }
  }
  async function muteTrack(identity: string, trackSid: string, label: string) {
    const key = identity + trackSid; setBusy(key); setNotice("");
    try {
      const response = await fetch("/api/livekit/moderate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId, action: "mute_track", identity, trackSid }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to mute participant.");
      setNotice(label + " muted.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to mute participant."); }
    finally { setBusy(""); }
  }
  async function muteAllAudio() {
    setBusy("all-audio"); setNotice("");
    try {
      const response = await fetch("/api/livekit/moderate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId, action: "mute_all_audio" }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to mute all microphones.");
      setNotice("All student microphones have been muted.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to mute all microphones."); }
    finally { setBusy(""); }
  }

  const remoteParticipants = participants.filter((participant) => participant.identity !== localParticipant.identity);
  return <section className="lk-class-controls" aria-label="Classroom audio and video controls">
    <div className="lk-self-controls">
      <div><strong>Your devices</strong><span>Control your own camera and microphone.</span></div>
      <div className="lk-control-actions">
        <button type="button" onClick={toggleCamera} disabled={!!busy}>{isCameraEnabled ? "Turn camera off" : "Turn camera on"}</button>
        <button type="button" onClick={toggleMicrophone} disabled={!!busy}>{isMicrophoneEnabled ? "Mute my mic" : "Unmute my mic"}</button>
      </div>
    </div>
    {currentGroup && <div className="lk-breakout-current"><div><strong>Breakout Group {currentGroup.group_number}</strong><span>You are in a small-group discussion room.</span></div><button type="button" onClick={() => void breakoutAction("return_main")} disabled={!!busy}>Return to main class</button></div>}
    {isTeacher && (
      <div className="lk-breakout-panel">
        <div className="lk-teacher-heading"><div><strong>Breakout groups</strong><span>Split joined students into small discussion rooms.</span></div></div>
        <div className="lk-breakout-actions">
          <label>Students per group <select value={groupSize} onChange={(event) => setGroupSize(event.target.value)}><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6</option><option value="8">8</option></select></label>
          <button type="button" onClick={() => void breakoutAction("create_groups", { groupSize: Number(groupSize) })} disabled={!!busy || remoteParticipants.length === 0}>{busy === "create_groups" ? "Creating…" : "Create groups"}</button>
          {currentGroup && <button type="button" className="lk-breakout-secondary" onClick={() => void breakoutAction("return_main")} disabled={!!busy}>Return to main class</button>}
        </div>
        {groups.length > 0 && <div className="lk-breakout-list">{groups.map((group) => <div className="lk-breakout-row" key={group.id}><div><strong>Group {group.group_number}</strong><span>{group.live_class_breakout_members?.map((member) => member.participant_name).join(", ") || "Assigned students"}</span></div><button type="button" onClick={() => void breakoutAction("join_group", { groupId: group.id })} disabled={!!busy || currentGroup?.id === group.id}>Join group</button></div>)}</div>}
      </div>
    )}
    {isTeacher && (
      <div className="lk-teacher-controls">
        <div className="lk-teacher-heading"><div><strong>Tutor controls</strong><span>Mute a student's camera or microphone, or mute all student microphones.</span></div><button type="button" className="lk-mute-all" onClick={muteAllAudio} disabled={!!busy}>{busy === "all-audio" ? "Muting…" : "Mute all student mics"}</button></div>
        {remoteParticipants.length === 0 ? <p className="lk-no-students">No other participants have joined yet.</p> : <div className="lk-participant-list">{remoteParticipants.map((participant) => {
          const publications = Array.from(participant.trackPublications.values() as Iterable<{ source: Track.Source; trackSid: string; isMuted: boolean }>);
          const camera = publications.find((publication) => publication.source === Track.Source.Camera);
          const microphone = publications.find((publication) => publication.source === Track.Source.Microphone);
          return <div className="lk-participant-row" key={participant.identity}><div><strong>{participant.name || participant.identity}</strong><span>{participant.isSpeaking ? "Speaking" : "In classroom"}</span></div><div className="lk-control-actions">
            {camera && !camera.isMuted && <button type="button" onClick={() => muteTrack(participant.identity, camera.trackSid, (participant.name || "Student") + "'s camera")} disabled={!!busy}>Turn camera off</button>}
            {microphone && !microphone.isMuted && <button type="button" onClick={() => muteTrack(participant.identity, microphone.trackSid, (participant.name || "Student") + "'s microphone")} disabled={!!busy}>Mute mic</button>}
            {(!camera || camera.isMuted) && (!microphone || microphone.isMuted) && <span className="lk-muted-label">Camera / mic muted</span>}
          </div></div>;
        })}</div>}
      </div>
    )}
    {notice && <p className="lk-control-notice" role="status">{notice}</p>}
  </section>;
}

export default function LiveRoom({ classId, guestName }: { classId: string; guestName?: string }) {
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [left, setLeft] = useState(false);
  const switchingRef = useRef(false);
  const credentialsRef = useRef<Credentials | null>(null);\n  const guestIdentityRef = useRef<string>(guestName ? crypto.randomUUID() : "");
  credentialsRef.current = credentials;

  async function refreshRoom(roomName?: string) {
    const response = await fetch("/api/livekit/token", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId, ...(roomName ? { breakoutRoomName: roomName } : {}), ...(guestName ? { guestName, guestIdentity: guestIdentityRef.current } : {}) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not reconnect to the classroom.");
    switchingRef.current = true;
    setCredentials(data as Credentials);
    window.setTimeout(() => { switchingRef.current = false; }, 2500);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/livekit/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId, ...(guestName ? { guestName, guestIdentity: guestIdentityRef.current } : {}) }) })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not join this class."); return data as Credentials; })
      .then((data) => { if (active) setCredentials(data); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not join this class."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, guestName]);

  useEffect(() => {
    if (!credentials) return;
    const checkAssignment = async () => {
      try {
        const response = await fetch("/api/livekit/breakout?classId=" + encodeURIComponent(classId), { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        const relation = data.membership?.live_class_breakout_groups;
        const group = Array.isArray(relation) ? relation[0] : relation;
        const desiredRoom = group?.room_name || (credentialsRef.current?.roomName.includes("-breakout-") ? "" : credentialsRef.current?.roomName);
        if (desiredRoom && desiredRoom !== credentialsRef.current?.roomName) await refreshRoom(desiredRoom);
        if (!group && credentialsRef.current?.roomName.includes("-breakout-")) await refreshRoom();
      } catch { /* Retry on the next status poll. */ }
    };
    const timer = window.setInterval(() => { void checkAssignment(); }, 2500);
    return () => window.clearInterval(timer);
  }, [classId, credentials?.roomName]);

  if (loading) return <div className="live-state"><span className="live-spinner" /><h2>Preparing your classroom…</h2><p>Checking your access and connecting securely.</p></div>;
  if (error) return <div className="live-state"><span className="live-state-icon">!</span><h2>Unable to join</h2><p>{error}</p><a className="live-back-link" href="/dashboard/live-classes">Back to live classes</a></div>;
  if (left) return <div className="live-state"><span className="live-state-icon">✓</span><h2>You left the classroom</h2><p>You can return to the live classes page.</p><a className="live-back-link" href="/dashboard/live-classes">Back to live classes</a></div>;
  if (!credentials) return null;

  return <div className="live-room-shell">
    <LiveKitRoom key={credentials.roomName} token={credentials.participantToken} serverUrl={credentials.serverUrl} connect={true}
      audio={true} video={true} onDisconnected={() => { if (!switchingRef.current) setLeft(true); }} data-lk-theme="default"
      style={{ height: "calc(100vh - 72px)" }}>
      <ClassroomControls classId={classId} isTeacher={credentials.isTeacher} onRefreshRoom={refreshRoom} />
      <LiveReactions />
      <VideoConference />
    </LiveKitRoom>
  </div>;
}
