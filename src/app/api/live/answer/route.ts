import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { aiConfigured, anthropic, ANSWER_MODEL, backgroundBlocks, SYSTEM_PROMPT } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SESSION_MAX_MS = 3 * 60 * 60 * 1000; // a credit covers up to 3 hours
const MAX_IMAGE_BASE64 = 6_000_000; // ~4.5 MB JPEG

const bodySchema = z.object({
  interviewId: z.string().min(1).max(40),
  question: z.string().trim().max(6000).default(""),
  mode: z.enum(["answer", "screen", "chat"]).default("answer"),
  image: z.string().max(MAX_IMAGE_BASE64).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!aiConfigured()) return NextResponse.json({ error: "AI is not configured. Add ANTHROPIC_API_KEY to .env and restart." }, { status: 503 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { interviewId, question, mode, image } = parsed.data;
  if (!question && !image) return NextResponse.json({ error: "Nothing to answer yet." }, { status: 400 });

  if (!(await rateLimit("live-answer", user.id, 90, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many requests. Slow down for a minute." }, { status: 429 });
  }

  const interview = await db.interview.findFirst({
    where: { id: interviewId, userId: user.id },
    include: { questions: { orderBy: { position: "desc" }, take: 4 } },
  });
  if (!interview) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  if (interview.status !== "live") return NextResponse.json({ error: "This session has ended." }, { status: 409 });
  if (Date.now() - interview.startedAt.getTime() > SESSION_MAX_MS) {
    return NextResponse.json({ error: "This session reached its 3-hour limit. Start a new one." }, { status: 409 });
  }

  // Recent exchanges give follow-up questions context; they go after the cached background.
  const recent = [...interview.questions].reverse();
  const recentText = recent.length
    ? `Earlier in this conversation:\n${recent.map((q) => `Q: ${q.question}\nMy answer: ${q.answer}`).join("\n\n")}\n\n`
    : "";

  const task =
    mode === "screen"
      ? `The screenshot shows what is on my screen right now (often a coding problem or diagram).${question ? ` Context: "${question}".` : ""} Explain the problem in one line, then the approach I should talk through, key steps, edge cases, and time/space complexity. Add a short solution sketch only if it is a coding problem.`
      : mode === "chat"
        ? `Private note to Dragon (not said aloud by anyone): ${question}`
        : `The other person just said:\n"""${question}"""\n\nWhat should I say?`;

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...(await backgroundBlocks(user, { company: interview.company, role: interview.role })),
  ];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } });
  content.push({ type: "text", text: recentText + task });

  const stream = anthropic().beta.messages.stream(
    {
      model: ANSWER_MODEL,
      max_tokens: 4096, // answers are deliberately short and speakable
      output_config: { effort: "low" }, // live use: speed matters more than depth
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
      // If a safety classifier declines, the API retries on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    },
    { signal: req.signal },
  );

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let answer = "";
      stream.on("text", (delta) => {
        answer += delta;
        controller.enqueue(encoder.encode(delta));
      });
      try {
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          const note = "\n\n(Dragon can't help with this one.)";
          answer += note;
          controller.enqueue(encoder.encode(note));
        }
        if (answer.trim()) {
          const last = await db.interviewQA.findFirst({ where: { interviewId }, orderBy: { position: "desc" } });
          await db.interviewQA.create({
            data: {
              interviewId,
              position: (last?.position ?? 0) + 1,
              question: mode === "screen" ? `[Screen] ${question || "Explain what's on my screen"}` : mode === "chat" ? `[Note] ${question}` : question,
              answer: answer.trim(),
            },
          });
        }
        controller.close();
      } catch (err) {
        if (req.signal.aborted) return controller.close();
        const msg =
          err instanceof Anthropic.AuthenticationError
            ? "The Anthropic API key is invalid. Check ANTHROPIC_API_KEY in .env."
            : err instanceof Anthropic.RateLimitError
              ? "Claude is rate-limited right now. Try again in a moment."
              : err instanceof Anthropic.APIError
                ? `Claude API error (${err.status ?? "network"}). Try again.`
                : "Something went wrong while answering.";
        console.error("[live/answer]", err);
        controller.enqueue(encoder.encode(`\n\n⚠ ${msg}`));
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
