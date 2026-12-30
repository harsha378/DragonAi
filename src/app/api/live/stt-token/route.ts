import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tells the browser which speech-to-text engine to use.
 * With OPENAI_API_KEY set, returns a short-lived OpenAI client secret (the real key stays on the server).
 * Without it, the browser falls back to Chrome's built-in speech recognition (microphone only).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ provider: "browser" });

  if (!(await rateLimit("stt-token", user.id, 60, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      expires_after: { anchor: "created_at", seconds: 120 },
      session: {
        type: "transcription",
        audio: {
          input: {
            format: { type: "audio/pcm", rate: 24000 },
            transcription: { model: "gpt-4o-mini-transcribe", language: "en" },
            turn_detection: { type: "server_vad", silence_duration_ms: 400 },
            noise_reduction: { type: "near_field" },
          },
        },
      },
    }),
    cache: "no-store",
  }).catch(() => null);

  if (!res?.ok) {
    console.error("[stt-token] OpenAI session request failed", res?.status);
    return NextResponse.json({ provider: "browser", warning: "OpenAI token request failed; using browser speech recognition." });
  }
  const data = (await res.json()) as { value?: string };
  const token = data.value;
  if (!token) return NextResponse.json({ provider: "browser" });
  return NextResponse.json({ provider: "openai", token });
}
