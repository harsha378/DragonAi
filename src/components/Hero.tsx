"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight, Play, ShieldCheck, Sparkles } from "lucide-react";
import { CopilotDemo } from "./CopilotDemo";

const fade = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease: [0.21, 0.6, 0.35, 1] as const },
});

export function Hero() {
  // The product window starts tilted back in 3D and flattens as it scrolls into view.
  const demoRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: demoRef, offset: ["start end", "start 25%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const rotateX = useTransform(progress, [0, 1], [28, 0]);
  const scale = useTransform(progress, [0, 1], [0.9, 1]);

  return (
    <section id="top" className="relative overflow-hidden pb-24 pt-32 sm:pt-40">
      {/* Background layers */}
      <div className="bg-grid absolute inset-0 -z-10" />
      <div className="absolute left-1/2 top-[-280px] -z-10 h-[620px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.16),rgba(14,165,233,0.07)_40%,transparent_70%)] blur-2xl" />

      <div className="container-x relative text-center">
        <motion.a href="#code-typer" {...fade(0)} className="eyebrow mx-auto hover:border-brand-500/50">
          <Sparkles size={13} />
          New: Dragon Vision solves on-screen coding and system design questions
          <ArrowRight size={13} />
        </motion.a>

        <motion.h1
          {...fade(0.1)}
          className="mx-auto mt-7 max-w-4xl font-display drop-shadow-[0_10px_40px_rgba(37,99,235,0.35)] text-[2.5rem] font-bold leading-[1.05] tracking-tight text-slate-900 sm:text-6xl md:text-7xl"
        >
          Race ahead in <span className="text-gradient animate-flicker">every</span>
          <br className="hidden sm:block" /> interview.
        </motion.h1>

        <motion.p {...fade(0.2)} className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
          Dragon AI listens with you in real time and streams sharp answers grounded in your resume, in under a
          second. The overlay stays invisible on Zoom, Meet and Teams screen shares.
        </motion.p>

        <motion.div {...fade(0.3)} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href="/signup" className="btn-primary w-full px-7 py-3.5 text-base sm:w-auto">
            Start free interview <ArrowRight size={18} />
          </a>
          <a href="#how-it-works" className="btn-ghost w-full px-7 py-3.5 text-base sm:w-auto">
            <Play size={16} className="text-brand-600" /> See how it works
          </a>
        </motion.div>

        <motion.p {...fade(0.4)} className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck size={14} className="text-brand-600" />
          First interview free · No credit card · Windows, macOS & Linux
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 60, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.5, ease: [0.21, 0.6, 0.35, 1] }}
          className="mt-16 text-left [perspective:1400px] sm:mt-20"
        >
          <motion.div ref={demoRef} style={{ rotateX, scale, transformOrigin: "50% 0%" }}>
            <CopilotDemo />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
