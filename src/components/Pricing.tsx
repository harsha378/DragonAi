"use client";

import { useState } from "react";
import { Check, Flame, Lock } from "lucide-react";
import { Reveal } from "./Reveal";
import { TiltCard } from "./TiltCard";
import { PLANS, formatPrice as fmt, type Currency } from "@/lib/plans";

export function Pricing() {
  const [currency, setCurrency] = useState<Currency>("INR");

  return (
    <section id="pricing" className="relative scroll-mt-20 py-28">
      <div className="absolute inset-x-0 top-20 -z-10 mx-auto h-[500px] max-w-5xl bg-[radial-gradient(ellipse_at_center,rgba(29,78,216,0.14),transparent_65%)]" />
      <div className="container-x">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">Pricing</span>
          <h2 className="section-title mt-5">
            Pay per interview. <span className="text-gradient">Never per month.</span>
          </h2>
          <p className="section-sub">One credit per interview. No subscriptions, no lock-in, and your first one is on us.</p>

          <div className="mt-8 inline-flex rounded-xl border border-slate-900/10 bg-slate-900/[0.03] p-1" role="group" aria-label="Currency">
            {(["INR", "USD"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                aria-pressed={currency === c}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                  currency === c ? "bg-brand-500/20 text-brand-700" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {c === "INR" ? "₹ INR" : "$ USD"}
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-14 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.08}>
              <TiltCard
                max={6}
                className={`card flex h-full flex-col p-7 ${
                  p.popular ? "border-glow border-transparent bg-gradient-to-b from-brand-500/[0.14] to-slate-50/90 shadow-glow-lg" : ""
                }`}
              >
                {p.popular && (
                  <span className="absolute -top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand-gradient px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                    <Flame size={12} /> Most popular
                  </span>
                )}
                <h3 className="font-display text-xl font-semibold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-sm text-slate-600">{p.blurb}</p>
                <div className="mt-6 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-bold text-slate-900">{fmt(p.price[currency], currency)}</span>
                </div>
                <span className="mt-1 text-sm text-slate-500">{p.unit}</span>

                <ul className="mt-7 flex-1 space-y-3">
                  {p.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <Check size={16} className="mt-0.5 shrink-0 text-brand-600" />
                      {perk}
                    </li>
                  ))}
                </ul>

                <a href={p.purchasable ? `/buy?plan=${p.id}` : "/signup"} className={`mt-8 ${p.popular ? "btn-primary" : "btn-ghost"}`}>
                  {p.cta}
                </a>
              </TiltCard>
            </Reveal>
          ))}
        </div>

        <p className="mt-10 flex items-center justify-center gap-2 text-center text-xs text-slate-500">
          <Lock size={12} /> Secure checkout via UPI, cards and net banking · INR prices include 18% GST
        </p>
      </div>
    </section>
  );
}
