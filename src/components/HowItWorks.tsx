import { FileText, MonitorPlay, Zap } from "lucide-react";
import { Reveal } from "./Reveal";
import { TiltCard } from "./TiltCard";

const STEPS = [
  {
    icon: FileText,
    title: "Feed the dragon",
    body: "Upload your resume and paste the job description. Dragon builds a profile of your projects, wins and metrics in seconds.",
  },
  {
    icon: MonitorPlay,
    title: "Launch the stealth overlay",
    body: "Open the desktop app before your call. It captures system audio locally and stays out of every screen-capture API.",
  },
  {
    icon: Zap,
    title: "Answer at full speed",
    body: "As the interviewer speaks, a first-person answer streams into your overlay. Glance, adapt it, and deliver it in your own voice.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative scroll-mt-20 py-28">
      <div className="container-x">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">How it works</span>
          <h2 className="section-title mt-5">
            Ready in <span className="text-gradient">three minutes</span>.
          </h2>
          <p className="section-sub">No setup wizard, no learning curve. Upload, launch, and talk.</p>
        </Reveal>

        <div className="relative mt-16 grid gap-6 md:grid-cols-3">
          {/* Connecting line on desktop */}
          <div className="absolute left-[16%] right-[16%] top-10 hidden h-px bg-gradient-to-r from-transparent via-brand-500/40 to-transparent md:block" />

          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.12}>
              <TiltCard className="card group h-full p-7 transition-colors hover:border-brand-500/30">
                <div className="relative mb-6 flex h-20 items-start">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-500/30 bg-slate-50 shadow-glow transition group-hover:scale-105">
                    <s.icon className="text-brand-600" size={24} />
                  </div>
                  <span className="ml-auto font-display text-5xl font-bold text-slate-900/[0.06]">0{i + 1}</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-3 leading-relaxed text-slate-600">{s.body}</p>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
