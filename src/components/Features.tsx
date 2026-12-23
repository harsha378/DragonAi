import { AudioLines, BrainCircuit, EyeOff, ScanEye, Keyboard, Smartphone, LineChart, Swords, Languages, type LucideIcon } from "lucide-react";
import { Reveal } from "./Reveal";
import { TiltCard } from "./TiltCard";

type Feature = { icon: LucideIcon; title: string; body: string; className?: string; tag?: string };

const FEATURES: Feature[] = [
  {
    icon: AudioLines,
    title: "Live word-by-word transcription",
    body: "See every question as it's spoken, with no waiting for silence. Speaker detection keeps your words separate from the interviewer's.",
    className: "md:col-span-2",
  },
  {
    icon: EyeOff,
    title: "True stealth overlay",
    body: "Excluded from capture at the OS level. Zoom, Meet, Teams and recordings never see it.",
  },
  {
    icon: BrainCircuit,
    title: "Answers that sound like you",
    body: "Grounded in your resume, projects and the exact JD. First person, with your real metrics and no chatbot voice.",
  },
  {
    icon: ScanEye,
    title: "Dragon Vision",
    tag: "New",
    body: "Capture a shared diagram, code snippet or case slide. Dragon reads it and folds it into the answer as context.",
    className: "md:col-span-2",
  },
  {
    icon: Keyboard,
    title: "Auto Code-Typer",
    body: "Generates clean, runnable solutions and types them into any editor at a natural human pace.",
  },
  {
    icon: Smartphone,
    title: "Phone companion",
    body: "Scan a QR code to stream answers to your phone, so nothing sits on your main screen at all.",
  },
  {
    icon: Swords,
    title: "Mock interview arena",
    tag: "Advanced",
    body: "Practice against an AI interviewer tuned to the company and role, with follow-ups that push back.",
  },
  {
    icon: LineChart,
    title: "Post-interview scorecard",
    tag: "Advanced",
    body: "Every session gets a transcript, per-answer scores, filler-word stats and the questions to prep before round two.",
    className: "md:col-span-2",
  },
  {
    icon: Languages,
    title: "Every role, every accent",
    body: "SWE, PM, data, design, finance, consulting and sales. Tuned for Indian, US and UK English, plus 40+ languages.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative scroll-mt-20 py-28">
      <div className="absolute inset-x-0 top-0 -z-10 h-[600px] bg-[radial-gradient(ellipse_50%_50%_at_50%_0%,rgba(37,99,235,0.10),transparent)]" />
      <div className="container-x">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">Features</span>
          <h2 className="section-title mt-5">
            Built for the <span className="text-gradient">heat</span> of a live interview.
          </h2>
          <p className="section-sub">Everything a co-pilot should do, plus the tools that help you prepare and get better after every round.</p>
        </Reveal>

        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.08} className={f.className}>
              <TiltCard className="card group h-full overflow-hidden p-7 transition-colors duration-300 hover:border-brand-500/30">
                <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-500/0 blur-3xl transition duration-500 group-hover:bg-brand-500/20" />
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/[0.08]">
                    <f.icon size={20} className="text-brand-600" />
                  </div>
                  {f.tag && (
                    <span className="rounded-full border border-volt-400/30 bg-volt-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-volt-700">
                      {f.tag}
                    </span>
                  )}
                </div>
                <h3 className="mt-6 font-display text-lg font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{f.body}</p>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
