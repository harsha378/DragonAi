"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getPlan, type Currency } from "@/lib/plans";
import {
  createRazorpayOrder,
  demoCheckoutAllowed,
  markPaymentPaid,
  razorpayConfigured,
  verifyCheckoutSignature,
} from "@/lib/payments";

export type CheckoutResult =
  | { mode: "razorpay"; keyId: string; orderId: string; amount: number; currency: string; name: string; email: string; phone?: string }
  | { mode: "demo"; credits: number }
  | { error: string };

export async function startCheckout(planId: string, currency: Currency): Promise<CheckoutResult> {
  const user = await requireUser();
  const plan = getPlan(planId);
  if (!plan || !plan.purchasable) return { error: "That plan isn't available." };
  if (currency !== "INR" && currency !== "USD") return { error: "Unsupported currency." };

  const amount = plan.price[currency] * 100;
  const payment = await db.payment.create({
    data: {
      userId: user.id,
      planId: plan.id,
      credits: plan.credits,
      amount,
      currency,
      provider: razorpayConfigured() ? "razorpay" : "demo",
    },
  });

  if (razorpayConfigured()) {
    try {
      const order = await createRazorpayOrder(amount, currency, payment.id);
      await db.payment.update({ where: { id: payment.id }, data: { providerOrderId: order.id } });
      return {
        mode: "razorpay",
        keyId: process.env.RAZORPAY_KEY_ID!,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        name: user.name,
        email: user.email,
        phone: user.phone ?? undefined,
      };
    } catch (e) {
      console.error(e);
      await db.payment.update({ where: { id: payment.id }, data: { status: "failed" } });
      return { error: "Couldn't start checkout. Please try again in a moment." };
    }
  }

  if (demoCheckoutAllowed()) {
    await markPaymentPaid({ id: payment.id }, "demo");
    revalidatePath("/", "layout");
    return { mode: "demo", credits: plan.credits };
  }

  await db.payment.update({ where: { id: payment.id }, data: { status: "failed" } });
  return { error: "Payments are not configured yet. Please contact support." };
}

export async function confirmRazorpayPayment(orderId: string, paymentId: string, signature: string) {
  const user = await requireUser();
  if (!verifyCheckoutSignature(orderId, paymentId, signature)) return { error: "Payment verification failed." };

  const payment = await db.payment.findUnique({ where: { providerOrderId: orderId } });
  if (!payment || payment.userId !== user.id) return { error: "Payment not found." };

  const result = await markPaymentPaid({ providerOrderId: orderId }, paymentId);
  revalidatePath("/", "layout");
  return result.ok ? { credits: payment.credits } : { error: "Payment not found." };
}
