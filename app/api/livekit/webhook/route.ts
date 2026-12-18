import { NextRequest, NextResponse } from "next/server";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { WebhookReceiver } from "livekit-server-sdk";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createR2Client, getR2BucketName } from "@/lib/r2";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const authorization = request.headers.get("authorization");
  if (!apiKey || !apiSecret || !authorization) {
    return NextResponse.json({ error: "Webhook authentication is not configured." }, { status: 401 });
  }

  try {
    const rawBody = await request.text();
    const receiver = new WebhookReceiver(apiKey, apiSecret);
    const event = await receiver.receive(rawBody, authorization);
    if (event.event !== "egress_ended" || !event.egressInfo?.egressId) {
      return NextResponse.json({ received: true });
    }

    const info = event.egressInfo;
    const file = info.fileResults?.[0];
    const supabase = createAdminSupabaseClient();
    const { data: liveClass, error: lookupError } = await supabase
      .from("live_classes")
      .select("id,recording_path")
      .eq("recording_egress_id", info.egressId)
      .maybeSingle();

    if (lookupError) {
      console.error("Recording webhook class lookup failed:", lookupError);
      return NextResponse.json({ error: "Could not find the recording class." }, { status: 500 });
    }
    if (!liveClass) return NextResponse.json({ received: true });

    // Egress can report a completed file before it is actually readable from object storage.
    // Mark it ready only after confirming the exact R2 object exists.
    const recordingKey = typeof liveClass.recording_path === "string" && liveClass.recording_path.startsWith("r2/")
      ? liveClass.recording_path
      : null;
    let storageError: unknown = null;
    let objectExists = false;

    if (Number(info.status) === 3 && file?.location && recordingKey) {
      try {
        const r2 = createR2Client();
        await r2.send(new HeadObjectCommand({
          Bucket: getR2BucketName(),
          Key: recordingKey,
        }));
        objectExists = true;
      } catch (error) {
        storageError = error;
        console.error("LiveKit egress completed but R2 object is not available yet:", {
          classId: liveClass.id,
          recordingKey,
          error,
        });
      }
    }

    const ready = Number(info.status) === 3 && !!file?.location && objectExists;
    const failureReason = !file?.location
      ? (info.error || "LiveKit did not return a recording file.")
      : !recordingKey
        ? "The recording storage path is missing or is not an R2 path."
        : storageError
          ? "LiveKit completed the recording, but the video file could not be found in R2."
          : (info.error || "The recording could not be completed.");

    const { error } = await supabase.from("live_classes").update({
      recording_status: ready ? "ready" : "failed",
      recording_error: ready ? null : failureReason,
      recording_ended_at: new Date().toISOString(),
    }).eq("recording_egress_id", info.egressId);

    if (error) {
      console.error("Recording webhook database update failed:", error);
      return NextResponse.json({ error: "Could not update recording status." }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("LiveKit webhook validation failed:", error);
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }
}
