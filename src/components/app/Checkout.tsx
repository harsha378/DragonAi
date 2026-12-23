"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Flame, Loader2, AlertCircle, FlaskConical } from "lucide-react";
import { PLANS, formatPrice, type Currency } from "@/lib/plans";
import { confirmRazorpayPayment, startCheckout } from "@/app/actions/payments";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: () => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function Checkout({ demoMode }: { demoMode: boolean }) {
  const router = useRouter();
  const [currency, setCurrency] = useState<Currency>("INR");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  const plans = PLANS.filter((p) => p.purchasable);

  const done = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setBusyPlan(null);
    if (type === "success") startTransition(() => router.refresh());
  };

  async function buy(planId: string) {
    setMessage(null);
    setBusyPlan(planId);
    const res = await startCheckout(planId, currency);

    if ("error" in res) return done("error", res.error);
    if (res.mode === "demo") return done("success", `Demo payment complete: ${res.credits} credit${res.credits > 1 ? "s" : ""} added to your account.`);

    if (!(await loadRazorpay()) || !window.Razorpay) return done("error", "Couldn't load the payment window. Check your connection and try again.");

    const rzp = new window.Razorpay({
      key: res.keyId,
      order_id: res.orderId,
      amount: res.amount,
      currency: res.currency,
      name: "Dragon AI",
      description: "Interview credits",
      prefill: { name: res.name, email: res.email, contact: res.phone },
      theme: { color: "#2563eb" },
      handler: async (r: RazorpayResponse) => {
        const out = await confirmRazorpayPayment(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature);
        if ("error" in out && out.error) done("error", `${out.error} If you were charged, credits will be added automatically within a few minutes.`);
        else done("success", `Payment successful: ${out.credits} credit${out.credits! > 1 ? "s" : ""} added. Happy interviewing! 🔥`);
      },
      modal: { ondismiss: () => setBusyPlan(null) },
    });
    rzp.on("payment.failed", () => done("error", "Payment failed. You haven't been charged. Please try again."));
    rzp.open();
  }

  return (
    <>
      {demoMode && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-volt-400/25 bg-volt-400/[0.07] px-4 py-3 text-sm text-volt-700">
          <FlaskConical size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong className="font-semibold">Demo checkout.</strong> Razorpay keys aren&apos;t configured, so purchases add credits instantly without
            charging. This mode is disabled in production.
          </span>
        </div>
      )}

      {message && (
        <div
          role={message.type === "error" ? "alert" : "status"}
          className={`mb-6 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            message.type === "success" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600" : "border-accent-500/30 bg-accent-500/10 text-accent-600"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
          {message.text}
        </div>
      )}

      <div className="mb-6 inline-flex rounded-xl border border-slate-900/10 bg-slate-900/[0.03] p-1" role="group" aria-label="Currency">
        {(["INR", "USD"] as const).map((c) => (
          <button
            key={c}
            onClick={() => setCurrency(c)}
            aria-pressed={currency === c}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${currency === c ? "bg-brand-500/20 text-brand-700" : "text-slate-600 hover:text-slate-900"}`}
          >
            {c === "INR" ? "₹ INR" : "$ USD"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const perCredit = Math.round(p.price[currency] / p.credits);
          return (
            <div
              key={p.id}
              className={`card relative flex flex-col p-6 ${p.popular ? "border-glow border-transparent bg-gradient-to-b from-brand-500/[0.12] to-slate-50 shadow-glow" : ""}`}
            >
              {p.popular && (
                <span className="absolute -top-3 left-6 flex items-center gap-1 rounded-full bg-brand-gradient px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  <Flame size={12} /> Best value
                </span>
              )}
              <h2 className="font-display text-lg font-semibold text-slate-900">{p.name}</h2>
              <p className="text-sm text-slate-600">{p.blurb}</p>
              <div className="mt-5 font-display text-3xl font-bold text-slate-900">{formatPrice(p.price[currency], currency)}</div>
              <div className="mt-1 text-sm text-slate-500">
                {p.credits} credit{p.credits > 1 ? "s" : ""}
                {p.credits > 1 && ` · ${formatPrice(perCredit, currency)} each`}
              </div>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check size={15} className="mt-0.5 shrink-0 text-brand-600" />
                    {perk}
                  </li>
                ))}
              </ul>
              <button onClick={() => buy(p.id)} disabled={busyPlan !== null} className={`mt-6 ${p.popular ? "btn-primary" : "btn-ghost"} disabled:opacity-60`}>
                {busyPlan === p.id && <Loader2 size={16} className="animate-spin" />}
                {p.cta}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
