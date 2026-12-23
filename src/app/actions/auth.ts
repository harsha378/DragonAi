"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  createSession,
  destroySession,
  hashPassword,
  hashToken,
  newToken,
  safeNext,
  verifyPassword,
} from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { createSampleInterview } from "@/lib/sample-interview";
import { email as emailSchema, firstError, loginSchema, password as passwordSchema, signupSchema, type FormState } from "@/lib/validation";

// A real hash so failed lookups take as long as wrong passwords (no user enumeration by timing).
const DUMMY_HASH = "$2b$12$BKWAgppDxik8o7GEVwpowe8HnnGDeNwCQDq1uXuj1zQH5gApHsbGC";

// Echo non-secret fields back so React's post-action form reset doesn't wipe them.
const echo = (formData: FormData, keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const values = echo(formData, ["name", "email"]);
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ...firstError(parsed.error), values };
  const { name, email, password } = parsed.data;

  if (!(await rateLimit("signup", "", 10, 60 * 60 * 1000))) return { error: "Too many sign-ups from this network. Try again later.", values };

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "An account with this email already exists.", fieldErrors: { email: "Already registered. Sign in instead." }, values };

  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  await createSampleInterview(user.id);
  await createSession(user.id);
  redirect("/dashboard?welcome=1");
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const values = echo(formData, ["email"]);
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ...firstError(parsed.error), values };
  const { email, password } = parsed.data;

  if (!(await rateLimit("login", email, 8, 15 * 60 * 1000))) return { error: "Too many attempts. Wait 15 minutes and try again.", values };

  const user = await db.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) return { error: "Incorrect email or password.", values };

  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address." };
  const email = parsed.data;

  if (!(await rateLimit("reset", email, 5, 60 * 60 * 1000))) return { error: "Too many requests. Try again later." };

  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const token = newToken();
    await db.passwordReset.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    const link = `${process.env.APP_URL ?? "http://localhost:3000"}/reset-password?token=${token}`;
    // TODO: send via an email provider (Resend, SES, Postmark). Logged for local development.
    console.info(`[password-reset] ${email}: ${link}`);
  }

  // Same response either way so the form can't be used to discover accounts.
  return { success: "If an account exists for that email, a reset link is on its way. It expires in 1 hour." };
}

export async function resetPassword(_: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const parsed = passwordSchema.safeParse(formData.get("password"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data !== formData.get("confirm")) return { error: "Passwords do not match." };

  const reset = await db.passwordReset.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) return { error: "This reset link is invalid or has expired. Request a new one." };

  await db.$transaction([
    db.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(parsed.data) } }),
    db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: reset.userId } }),
  ]);
  redirect("/login?reset=1");
}
