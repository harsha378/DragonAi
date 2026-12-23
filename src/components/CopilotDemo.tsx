"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { EyeOff, Mic, Zap } from "lucide-react";
import { DragonMark } from "./Logo";

const SCRIPT = [
  {
    q: "Tell me about a time you had to make a tough technical trade-off.",
    a: "At my last role we had to ship real-time sync in six weeks. I chose an event-sourced queue over CRDTs: less elegant, but our team already knew it. I documented the migration path, we shipped on time, and p95 latency dropped 38%.",
    latency: "0.8s",
  },
  {
    q: "How would you design a rate limiter for a public API?",
    a: "I'd start with a sliding-window counter in Redis keyed by API key and route. That gives smooth limits without the burst problem of fixed windows. For multi-region, I'd allow a small per-region budget and reconcile asynchronously.",
    latency: "0.9s",
  },
  {
    q: "Why do you want to join our team?",
    a: "Your roadmap for the payments platform lines up with the ledger work I led at my last company. I'm excited to go deeper on reliability at scale, and your engineering blog shows you care about the craft the same way I do.",
    latency: "0.7s",
  },
];

type Phase = "listening" | "thinking" | "answering" | "done";

export function CopilotDemo() {
  const [idx, setIdx] = useState(0);
  const [qWords, setQWords] = useState(0);
  const [aChars, setAChars] = useState(0);
  const [phase, setPhase] = useState<Phase>("listening");

  const item = SCRIPT[idx];
  const words = item.q.split(" ");

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    if (phase === "listening") {
      if (qWords < words.length) t = setTimeout(() => setQWords((n) => n + 1), 140);
      else t = setTimeout(() => setPhase("thinking"), 350);
    } else if (phase === "thinking") {
      t = setTimeout(() => setPhase("answering"), 700);
    } else if (phase === "answering") {
      if (aChars < item.a.length) t = setTimeout(() => setAChars((n) => Math.min(n + 3, item.a.length)), 18);
      else t = setTimeout(() => setPhase("done"), 2600);
    } else {
      t = setTimeout(() => {
        setIdx((i) => (i + 1) % SCRIPT.length);
        setQWords(0);
        setAChars(0);
        setPhase("listening");
      }, 200);
    }
    return () => clearTimeout(t);
  }, [phase, qWords, aChars, words.length, item.a.length]);

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      {/* Glow under the mock window */}
      <div className="absolute -inset-x-10 -bottom-10 top-10 -z-10 rounded-[40px] bg-gradient-to-b from-brand-500/25 via-accent-500/10 to-transparent blur-3xl" />

      <div className="card overflow-hidden border-slate-900/10 bg-slate-50/80 shadow-glow-lg">
        {/* Fake meeting window chrome */}
        <div className="flex items-center justify-between border-b border-slate-900/[0.06] px-4 py-3">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </div>
          <span className="text-xs text-slate-500">Video interview · Senior Engineer · 00:14:32</span>
          <span className="flex items-center gap-1.5 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-600">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" /> Rec
          </span>
        </div>

        <div className="grid gap-4 p-4 md:grid-cols-[1fr_1.15fr] md:p-6">
          {/* Meeting tiles: what the interviewer sees */}
          <div className="grid grid-rows-2 gap-3">
            <div className="relative flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-200 to-slate-100">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-300/60 font-display text-xl text-slate-700">
                PK
              </div>
              <span className="absolute bottom-2 left-2 rounded-md bg-white/85 shadow-sm px-2 py-0.5 text-[11px] text-slate-700">
                Interviewer
              </span>
              {phase === "listening" && (
                <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-white/85 shadow-sm px-1.5 py-0.5 text-[10px] text-emerald-600">
                  <Mic size={10} /> speaking
                </span>
              )}
            </div>
            <div className="relative flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-200 to-slate-100">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-500/20 font-display text-xl text-brand-700">
                You
              </div>
              <span className="absolute bottom-2 left-2 rounded-md bg-white/85 shadow-sm px-2 py-0.5 text-[11px] text-slate-700">
                You · sharing screen
              </span>
              <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-white/85 shadow-sm px-1.5 py-0.5 text-[10px] text-slate-600">
                <EyeOff size={10} /> overlay hidden from share
              </span>
            </div>
          </div>

          {/* Dragon overlay: only you can see this */}
          <div className="border-glow relative rounded-xl bg-white/90 p-4 md:p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DragonMark className="h-5 w-5" />
                <span className="font-display text-sm font-semibold text-slate-900">Dragon AI</span>
                <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 text-[10px] text-slate-600">only visible to you</span>
              </div>
              <StatusPill phase={phase} latency={item.latency} />
            </div>

            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500">Interviewer</p>
            <p className="min-h-[3rem] text-sm leading-relaxed text-slate-800">
              {words.slice(0, qWords).join(" ")}
              {phase === "listening" && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-brand-500" />}
            </p>

            <div className="my-4 h-px bg-gradient-to-r from-transparent via-slate-900/10 to-transparent" />

            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-brand-600/80">Suggested answer</p>
            <div className="min-h-[7.5rem] text-sm leading-relaxed text-slate-900">
              {phase === "thinking" ? (
                <span className="inline-flex gap-1">
                  {[0, 1, 2].map((d) => (
                    <motion.span
                      key={d}
                      className="h-1.5 w-1.5 rounded-full bg-brand-500"
                      animate={{ opacity: [0.2, 1, 0.2] }}
                      transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }}
                    />
                  ))}
                </span>
              ) : (
                <>
                  {item.a.slice(0, aChars)}
                  {phase === "answering" && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-brand-500" />}
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
              <span className="rounded border border-slate-900/[0.06] px-1.5 py-0.5">Grounded in resume</span>
              <span className="rounded border border-slate-900/[0.06] px-1.5 py-0.5">Tailored to JD</span>
              <span className="rounded border border-slate-900/[0.06] px-1.5 py-0.5">STAR format</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ phase, latency }: { phase: Phase; latency: string }) {
  if (phase === "listening")
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Listening
      </span>
    );
  if (phase === "thinking")
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-volt-500/10 px-2 py-0.5 text-[10px] font-medium text-volt-600">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-volt-500" /> Thinking
      </span>
    );
  return (
    <span className="flex items-center gap-1 rounded-full bg-brand-500/15 px-2 py-0.5 text-[10px] font-medium text-brand-700">
      <Zap size={10} /> {latency} to first word
    </span>
  );
}
