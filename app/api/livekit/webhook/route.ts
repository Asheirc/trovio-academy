import { NextRequest, NextResponse } from "next/server";
import { WebhookReceiver } from "livekit-server-sdk";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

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
    const files = info.fileResults || [];
    const file = files[0];
    const completed = Number(info.status) === 3 && !!file?.location;
    const supabase = createAdminSupabaseClient();
    const { error } = await supabase.from("live_classes").update({
      recording_status: completed ? "ready" : "failed",
      recording_error: completed ? null : (info.error || "The recording could not be completed."),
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
