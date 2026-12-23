import { ArrowRight } from "lucide-react";
import { DownloadButtons } from "./DownloadButtons";
import { Reveal } from "./Reveal";
import { DragonMark } from "./Logo";

export function FinalCTA() {
  return (
    <section className="relative py-28">
      <div className="container-x">
        <Reveal className="border-glow relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-100/40 via-slate-50/60 to-white/70 backdrop-blur-sm px-6 py-20 text-center sm:px-16">
          <div className="absolute left-1/2 top-0 h-72 w-[700px] -translate-x-1/2 rounded-full bg-brand-500/25 blur-[100px]" />

          <div className="relative">
            <DragonMark className="mx-auto h-16 w-16 drop-shadow-[0_0_30px_rgba(37,99,235,0.7)]" />
            <h2 className="mx-auto mt-8 max-w-3xl font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
              Your next offer is <span className="text-gradient">one interview</span> away.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-slate-600">
              Set up in three minutes. Your first interview is free, no card required.
            </p>

            <DownloadButtons className="mt-10 sm:justify-center" />
            <a href="/signup" className="mt-6 inline-flex items-center gap-1 text-sm text-brand-700 hover:text-brand-700">
              Or create a free account first <ArrowRight size={14} />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
