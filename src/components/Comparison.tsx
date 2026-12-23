import { Check, Minus, X } from "lucide-react";
import { Reveal } from "./Reveal";
import { DragonMark } from "./Logo";

type Cell = boolean | "partial" | string;

const ROWS: { label: string; dragon: Cell; others: Cell }[] = [
  { label: "Time to first word", dragon: "< 1 second", others: "2–5 seconds" },
  { label: "Answers grounded in resume + JD", dragon: true, others: "partial" },
  { label: "Invisible on screen share", dragon: true, others: true },
  { label: "Reads shared screens and diagrams", dragon: true, others: "partial" },
  { label: "Auto Code-Typer", dragon: true, others: "partial" },
  { label: "Native Linux app", dragon: true, others: false },
  { label: "Phone companion mode", dragon: true, others: false },
  { label: "AI mock interview arena", dragon: true, others: false },
  { label: "Post-interview scorecard", dragon: true, others: false },
  { label: "Audio processed on-device", dragon: true, others: "partial" },
  { label: "Pay per interview, no subscription", dragon: true, others: false },
];

function Value({ v, hot }: { v: Cell; hot?: boolean }) {
  if (v === true)
    return (
      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${hot ? "bg-brand-500/20" : "bg-slate-900/[0.06]"}`}>
        <Check size={14} className={hot ? "text-brand-700" : "text-slate-600"} />
      </span>
    );
  if (v === false)
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/[0.03]">
        <X size={14} className="text-slate-400" />
      </span>
    );
  if (v === "partial")
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/[0.03]" title="Limited">
        <Minus size={14} className="text-slate-500" />
      </span>
    );
  return <span className={`text-sm font-semibold ${hot ? "text-brand-700" : "text-slate-500"}`}>{v}</span>;
}

export function Comparison() {
  return (
    <section id="compare" className="relative scroll-mt-20 py-28">
      <div className="container-x">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">Why Dragon</span>
          <h2 className="section-title mt-5">
            Other co-pilots whisper. <span className="text-gradient">Dragon roars.</span>
          </h2>
          <p className="section-sub">An end-to-end interview system, not just a chatbot glued to a microphone.</p>
        </Reveal>

        <Reveal delay={0.1} className="mx-auto mt-14 max-w-4xl overflow-x-auto">
          <div className="card min-w-[560px] overflow-hidden">
            <div className="grid grid-cols-[1.6fr_1fr_1fr] items-center border-b border-slate-900/[0.06] px-6 py-5">
              <span className="text-sm font-medium text-slate-500">Capability</span>
              <span className="flex items-center justify-center gap-2 font-display font-semibold text-slate-900">
                <DragonMark className="h-5 w-5" /> Dragon AI
              </span>
              <span className="text-center text-sm font-medium text-slate-500">Typical co-pilots</span>
            </div>
            {ROWS.map((r, i) => (
              <div
                key={r.label}
                className={`grid grid-cols-[1.6fr_1fr_1fr] items-center px-6 py-4 ${i % 2 ? "bg-slate-900/[0.015]" : ""}`}
              >
                <span className="text-sm text-slate-700">{r.label}</span>
                <span className="relative flex justify-center">
                  <Value v={r.dragon} hot />
                </span>
                <span className="flex justify-center">
                  <Value v={r.others} />
                </span>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
