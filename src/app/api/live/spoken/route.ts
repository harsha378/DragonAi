import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SPOKEN = 8000;
const bodySchema = z.object({ questionId: z.string().min(1).max(60), text: z.string().trim().min(1).max(4000) });

/** Adds what the candidate said to one of their own live-session questions. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (!(await rateLimit("live-spoken", user.id, 600, 10 * 60 * 1000))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const { questionId, text } = parsed.data;
  const saved = await db.$transaction(async (tx) => {
    const q = await tx.interviewQA.findFirst({ where: { id: questionId, interview: { userId: user.id } }, select: { spokenAnswer: true } });
    if (!q) return false;
    await tx.interviewQA.update({ where: { id: questionId }, data: { spokenAnswer: `${q.spokenAnswer ?? ""} ${text}`.trim().slice(0, MAX_SPOKEN) } });
    return true;
  });
  return saved ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Question not found." }, { status: 404 });
}
