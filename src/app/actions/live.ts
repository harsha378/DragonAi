"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai";

export type LiveFormState = { error?: string; values?: { company?: string; role?: string } } | undefined;

const startSchema = z.object({
  company: z.string().trim().max(80).optional(),
  role: z.string().trim().max(80).optional(),
});

export async function startLiveSession(_: LiveFormState, formData: FormData): Promise<LiveFormState> {
  const user = await requireUser();
  const values = { company: String(formData.get("company") ?? ""), role: String(formData.get("role") ?? "") };
  const parsed = startSchema.safeParse(values);
  if (!parsed.success) return { error: "Company and role must be 80 characters or fewer.", values };
  if (!aiConfigured()) return { error: "AI is not configured yet. Add ANTHROPIC_API_KEY to .env and restart the server.", values };

  // Take the credit and create the session together, so a credit is never lost or double-spent.
  const interview = await db.$transaction(async (tx) => {
    const charged = await tx.user.updateMany({ where: { id: user.id, credits: { gte: 1 } }, data: { credits: { decrement: 1 } } });
    if (charged.count === 0) return null;
    return tx.interview.create({
      data: {
        userId: user.id,
        company: parsed.data.company || null,
        role: parsed.data.role || user.targetRole || null,
        status: "live",
      },
    });
  });
  if (!interview) return { error: "You have no credits left. Buy credits to start a live session.", values };

  revalidatePath("/dashboard");
  redirect(`/live/${interview.id}`);
}

export async function endLiveSession(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const interview = await db.interview.findFirst({ where: { id, userId: user.id, status: "live" } });
  if (interview) {
    await db.interview.update({
      where: { id: interview.id },
      data: { status: "completed", durationSec: Math.round((Date.now() - interview.startedAt.getTime()) / 1000) },
    });
  }
  revalidatePath("/interviews");
  redirect(`/interviews/${id}`);
}
