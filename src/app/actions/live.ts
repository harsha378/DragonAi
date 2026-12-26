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

  const interview = await createSession(user.id, { company: parsed.data.company || null, role: parsed.data.role || user.targetRole || null, status: "live" });
  if (!interview) return { error: "You have no credits left. Buy credits to start a live session.", values };

  revalidatePath("/dashboard");
  redirect(`/live/${interview.id}`);
}

export async function startMockInterview(_: LiveFormState, formData: FormData): Promise<LiveFormState> {
  const user = await requireUser();
  const values = { company: String(formData.get("company") ?? ""), role: String(formData.get("role") ?? "") };
  const parsed = startSchema.safeParse(values);
  if (!parsed.success || !parsed.data.role) return { error: "Enter a role (up to 80 characters).", values };
  if (!aiConfigured()) return { error: "AI is not configured yet. Add ANTHROPIC_API_KEY to .env and restart the server.", values };

  const level = formData.get("level") === "Experienced" ? "Experienced" : "Fresher";
  const interview = await createSession(user.id, { company: parsed.data.company || null, role: `${parsed.data.role} (${level})`, status: "mock" });
  if (!interview) return { error: "You have no credits left. Buy credits to start a mock interview.", values };

  revalidatePath("/dashboard");
  redirect(`/mock/${interview.id}`);
}

/** Takes the credit and creates the session together, so a credit is never lost or double-spent. */
async function createSession(userId: string, data: { company: string | null; role: string | null; status: "live" | "mock" }) {
  return db.$transaction(async (tx) => {
    const charged = await tx.user.updateMany({ where: { id: userId, credits: { gte: 1 } }, data: { credits: { decrement: 1 } } });
    if (charged.count === 0) return null;
    return tx.interview.create({ data: { userId, ...data } });
  });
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
