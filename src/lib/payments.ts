import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

export const razorpayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

/** True once the user has completed at least one purchase. */
export const hasPurchased = async (userId: string) => Boolean(await db.payment.findFirst({ where: { userId, status: "paid" }, select: { id: true } }));

/** Demo checkout grants credits without payment. Never allowed in production. */
export const demoCheckoutAllowed = () => !razorpayConfigured() && process.env.NODE_ENV !== "production";

export async function createRazorpayOrder(amount: number, currency: string, receipt: string) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount, currency, receipt }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as { id: string; amount: number; currency: string };
}

function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string) {
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET ?? "")
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return safeEqualHex(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

/**
 * Mark a payment paid and grant its credits exactly once.
 * Safe to call from both the checkout callback and the webhook.
 */
export async function markPaymentPaid(paymentWhere: Prisma.PaymentWhereUniqueInput, providerPaymentId?: string) {
  return db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: paymentWhere });
    if (!payment) return { ok: false as const, reason: "not_found" };

    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: "created" },
      data: { status: "paid", paidAt: new Date(), providerPaymentId },
    });
    if (updated.count === 0) return { ok: true as const, alreadyPaid: true, payment };

    await tx.user.update({ where: { id: payment.userId }, data: { credits: { increment: payment.credits } } });
    return { ok: true as const, alreadyPaid: false, payment };
  });
}
