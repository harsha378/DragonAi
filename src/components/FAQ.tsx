"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { Reveal } from "./Reveal";

const FAQS = [
  {
    q: "Will the interviewer see Dragon on my screen share?",
    a: "On Windows and macOS, no. The overlay is excluded from screen capture at the operating-system level, so it never appears in Zoom, Google Meet or Microsoft Teams shares or recordings. On older Windows builds, stealth support may be limited. On Linux, see the Linux question below. The app checks your setup and warns you before your session.",
  },
  {
    q: "How fast are the answers?",
    a: "The first word usually appears in under a second after the interviewer finishes speaking, and most answers finish streaming within 3–4 seconds. Dragon starts drafting while the question is still being asked, so there's no awkward pause.",
  },
  {
    q: "Does it work for coding and system design rounds?",
    a: "Yes. Dragon Vision reads the problem from your screen, and Auto Code-Typer writes a runnable solution into any editor at a human pace. For system design, Dragon gives a structured outline covering requirements, APIs, data model, scaling and trade-offs.",
  },
  {
    q: "What happens to my audio and data?",
    a: "Audio is transcribed on your device and never uploaded or stored. Only the transcribed text is sent, encrypted, to generate answers. You can delete your resume, transcripts and account at any time from the dashboard.",
  },
  {
    q: "Which interview types and languages are supported?",
    a: "All of them: software engineering, product, data, design, finance, consulting, sales and more. Dragon is tuned for Indian, US and UK English accents and understands 40+ languages.",
  },
  {
    q: "How do credits work?",
    a: "One credit covers one interview session. Credits are added to your account instantly after payment and don't expire on the Wyrm pack. There's no subscription and nothing auto-renews.",
  },
  {
    q: "Which platforms does the desktop app support?",
    a: "Windows 10 (2004+) and Windows 11, macOS 12 Monterey and later on Apple Silicon and Intel, and Linux (Ubuntu 22.04+, Debian 12+, Fedora 38+ and similar) on x64 and ARM64. Linux builds ship as AppImage, .deb and .rpm.",
  },
  {
    q: "How does stealth mode work on Linux?",
    a: "Linux has no OS-level way to hide a window from screen capture, so we're upfront about it. On a Wayland session (GNOME 42+ or KDE Plasma 5.27+), share a specific window or browser tab and the overlay stays out of the share. A full-screen share, or any share on X11, can capture it. In those cases, use phone companion mode to keep answers off your monitor entirely.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="relative scroll-mt-20 py-28">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <Reveal>
          <span className="eyebrow">FAQ</span>
          <h2 className="section-title mt-5">
            Questions, <span className="text-gradient">answered</span>.
          </h2>
          <p className="section-sub">
            Can&apos;t find what you need? Write to{" "}
            <a href="mailto:hello@dragonai.app" className="text-brand-700 underline-offset-4 hover:underline">
              hello@dragonai.app
            </a>
            . We usually reply within a couple of hours.
          </p>
        </Reveal>

        <Reveal delay={0.1} className="space-y-3">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div
                key={f.q}
                className={`card overflow-hidden transition-colors ${isOpen ? "border-brand-500/30 bg-brand-500/[0.04]" : ""}`}
              >
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-6 px-6 py-5 text-left"
                >
                  <span className="font-medium text-slate-900">{f.q}</span>
                  <Plus
                    size={18}
                    className={`shrink-0 text-brand-600 transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <p className="px-6 pb-6 leading-relaxed text-slate-600">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
