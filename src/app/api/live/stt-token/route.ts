import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tells the browser which speech-to-text engine to use.
 * With DEEPGRAM_API_KEY set, returns a short-lived Deepgram token (the real key stays on the server).
 * Without it, the browser falls back to Chrome's built-in speech recognition (microphone only).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) return NextResponse.json({ provider: "browser" });

  if (!(await rateLimit("stt-token", user.id, 60, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const res = await fetch("https://api.deepgram.com/v1/auth/grant", {
    method: "POST",
    headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ttl_seconds: 60 }),
    cache: "no-store",
  }).catch(() => null);

  if (!res?.ok) {
    console.error("[stt-token] Deepgram grant failed", res?.status);
    return NextResponse.json({ provider: "browser", warning: "Deepgram token request failed; using browser speech recognition." });
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) return NextResponse.json({ provider: "browser" });
  return NextResponse.json({ provider: "deepgram", token: data.access_token });
}
