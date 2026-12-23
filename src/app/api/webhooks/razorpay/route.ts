import { NextResponse } from "next/server";
import { markPaymentPaid, verifyWebhookSignature } from "@/lib/payments";

// Backup path for crediting payments if the browser closes before the checkout callback runs.
// Configure in Razorpay Dashboard → Webhooks with events: payment.captured, order.paid.
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) return NextResponse.json({ error: "invalid signature" }, { status: 400 });

  const event = JSON.parse(raw) as {
    event: string;
    payload?: { payment?: { entity?: { id: string; order_id: string } } };
  };

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id) await markPaymentPaid({ providerOrderId: entity.order_id }, entity.id);
  }
  return NextResponse.json({ ok: true });
}
