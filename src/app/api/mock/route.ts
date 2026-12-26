import { NextResponse } from "next/server";
import { z } from "zod";
import { aiConfigured, aiErrorMessage, anthropic, ANSWER_MODEL, backgroundBlocks, SYSTEM_PROMPT } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeAnswer, HINTS, MOCK_QUESTIONS, nextQuestion, summarize } from "@/lib/mock";
import { rateLimit } from "@/lib/rate-limit";
import { SESSION_MAX_MS } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("next"), interviewId: z.string().min(1).max(40) }),
  z.object({ action: z.literal("help"), interviewId: z.string().min(1).max(40), level: z.enum(["answer", "hints"]) }),
  z.object({ action: z.literal("submit"), interviewId: z.string().min(1).max(40), questionId: z.string().min(1).max(40), answer: z.string().trim().max(6000) }),
  z.object({ action: z.literal("finish"), interviewId: z.string().min(1).max(40) }),
]);

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Mock interview steps. A question with an empty answer is the one being asked now. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.", 401);
  if (!aiConfigured()) return fail("AI is not configured. Add ANTHROPIC_API_KEY to .env and restart.", 503);
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Invalid request.", 400);
  const body = parsed.data;
  if (!(await rateLimit("mock", user.id, 90, 10 * 60 * 1000))) return fail("Too many requests. Slow down for a minute.", 429);

  const interview = await db.interview.findFirst({
    where: { id: body.interviewId, userId: user.id },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!interview) return fail("Mock interview not found.", 404);
  if (interview.status !== "mock") return fail("This mock interview has ended.", 409);
  if (body.action !== "finish" && Date.now() - interview.startedAt.getTime() > SESSION_MAX_MS) {
    return fail("This session reached its 3-hour limit. Finish it to see your scorecard.", 409);
  }

  const current = interview.questions.find((q) => !q.answer);
  const answered = interview.questions.filter((q) => q.answer);

  try {
    if (body.action === "next") {
      if (current) return NextResponse.json({ question: { id: current.id, position: current.position, question: current.question } });
      if (answered.length >= MOCK_QUESTIONS) return NextResponse.json({ done: true });
      const text = await nextQuestion(user, interview, answered);
      const position = answered.length + 1;
      // Two tabs may ask at once: keep whichever question was stored first.
      const q = await db.$transaction(async (tx) => {
        const existing = await tx.interviewQA.findFirst({ where: { interviewId: interview.id, position } });
        return existing ?? tx.interviewQA.create({ data: { interviewId: interview.id, position, question: text, answer: "" } });
      });
      return NextResponse.json({ question: { id: q.id, position: q.position, question: q.question } });
    }

    if (body.action === "submit") {
      if (!current || current.id !== body.questionId) return fail("That question was already answered. Refresh the page.", 409);
      const graded = body.answer
        ? await gradeAnswer(user, interview, { question: current.question, answer: body.answer })
        : { score: 0, feedback: "Skipped. Try it next time, even with a short answer.", better_answer: "" };
      await db.interviewQA.updateMany({
        where: { id: current.id, answer: "" },
        data: {
          answer: body.answer || "(skipped)",
          score: graded.score,
          feedback: graded.better_answer ? `${graded.feedback}\n\nA stronger answer:\n${graded.better_answer}` : graded.feedback,
        },
      });
      return NextResponse.json({ score: graded.score, feedback: graded.feedback, betterAnswer: graded.better_answer, last: answered.length + 1 >= MOCK_QUESTIONS });
    }

    if (body.action === "finish") {
      const score = answered.length ? Math.round(answered.reduce((sum, q) => sum + (q.score ?? 0), 0) / answered.length) : null;
      // A missing summary must not stop the student from getting their scorecard.
      const summary = answered.length
        ? await summarize(user, interview, answered).catch((e) => {
            console.error("[mock] summary failed", e);
            return null;
          })
        : null;
      const durationSec = Math.min(SESSION_MAX_MS / 1000, Math.round((Date.now() - interview.startedAt.getTime()) / 1000));
      await db.$transaction([
        db.interviewQA.deleteMany({ where: { interviewId: interview.id, answer: "" } }),
        db.interview.update({ where: { id: interview.id }, data: { status: "completed", score, summary, durationSec } }),
      ]);
      return NextResponse.json({ ok: true });
    }

    // help: stream a suggested answer or hints for the current question.
    if (!current) return fail("There is no question to help with yet.", 409);
    const stream = anthropic().beta.messages.stream(
      {
        model: ANSWER_MODEL,
        max_tokens: 4096,
        output_config: { effort: "low" },
        system: body.level === "hints" ? HINTS : SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: [
              ...(await backgroundBlocks(user, interview)),
              { type: "text", text: `The interviewer in a practice interview just asked:\n"""${current.question}"""\n\n${body.level === "hints" ? "Give me hints." : "What should I say?"}` },
            ],
          },
        ],
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      },
      { signal: req.signal },
    );
    const encoder = new TextEncoder();
    return new Response(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          stream.on("text", (t) => controller.enqueue(encoder.encode(t)));
          try {
            await stream.finalMessage();
            controller.close();
          } catch (err) {
            if (req.signal.aborted) return;
            console.error("[mock/help]", err);
            controller.enqueue(encoder.encode(`\n\n⚠ ${aiErrorMessage(err)}`));
            controller.close();
          }
        },
        cancel() {
          stream.abort();
        },
      }),
      { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } },
    );
  } catch (err) {
    console.error("[mock]", err);
    return fail(aiErrorMessage(err), 502);
  }
}
