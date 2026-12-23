import type { Metadata } from "next";
import { Check, Download, EyeOff, Info, Smartphone } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { OsIcon } from "@/components/OsIcon";
import { CopyCommand } from "@/components/CopyCommand";
import { DetectedPlatformBadge } from "@/components/DetectedPlatformBadge";
import { APP_VERSION, PLATFORMS } from "@/lib/downloads";

export const metadata: Metadata = {
  title: "Download · Dragon AI",
  description: "Download Dragon AI for Windows, macOS and Linux (AppImage, .deb, .rpm).",
};

export default function DownloadPage() {
  return (
    <>
      <Navbar />
      <main className="relative z-10 overflow-hidden pb-24 pt-32 sm:pt-40">
        <div className="bg-grid absolute inset-0 -z-10" />
        <div className="absolute left-1/2 top-[-280px] -z-10 h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.22),transparent_70%)] blur-2xl" />

        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">
              <Download size={13} /> Version {APP_VERSION}
            </span>
            <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
              Dragon AI for <span className="text-gradient">every desktop</span>.
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-slate-600">
              Native apps for Windows, macOS and Linux. Sign in with the same account on any of them, and your credits follow you.
            </p>
            <DetectedPlatformBadge />
          </div>

          <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {PLATFORMS.map((p) => (
              <section key={p.id} id={p.id} className="card flex scroll-mt-28 flex-col p-7 target:border-brand-500/50 target:shadow-glow">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/[0.08] text-brand-700">
                    <OsIcon os={p.id} size={22} />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">{p.name}</h2>
                    <span
                      className={`mt-0.5 inline-flex items-center gap-1 text-xs font-medium ${p.stealth === "full" ? "text-emerald-600" : "text-volt-700"}`}
                    >
                      <EyeOff size={12} /> {p.stealth === "full" ? "Full stealth mode" : "Window-share stealth"}
                    </span>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  {p.artifacts.map((a, i) => (
                    <div key={a.label} className="space-y-2">
                      <a href={a.href} className={`${i === 0 ? "btn-primary" : "btn-ghost"} w-full justify-between !px-4`}>
                        <span className="flex items-center gap-2">
                          <Download size={16} /> {a.label}
                        </span>
                        <span className={`text-xs font-normal ${i === 0 ? "text-white/80" : "text-slate-500"}`}>{a.note}</span>
                      </a>
                      {a.install && <CopyCommand command={a.install} />}
                    </div>
                  ))}
                </div>

                <div className="mt-7 border-t border-slate-900/[0.06] pt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Requirements</h3>
                  <ul className="mt-3 space-y-2">
                    {p.requirements.map((r) => (
                      <li key={r} className="flex items-start gap-2 text-sm text-slate-700">
                        <Check size={15} className="mt-0.5 shrink-0 text-brand-600" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-auto pt-7">
                  <p
                    className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
                      p.stealth === "full" ? "border-slate-900/[0.06] bg-slate-900/[0.02] text-slate-600" : "border-volt-400/20 bg-volt-400/[0.06] text-volt-700/90"
                    }`}
                  >
                    <Info size={14} className="mt-0.5 shrink-0" />
                    {p.stealthNote}
                  </p>
                </div>
              </section>
            ))}
          </div>

          {/* Linux screen-sharing guidance */}
          <section className="card mx-auto mt-16 max-w-4xl p-7 sm:p-9">
            <div className="flex items-center gap-3">
              <OsIcon os="linux" size={22} className="text-brand-700" />
              <h2 className="font-display text-xl font-semibold text-slate-900">Interviewing on Linux? Read this first.</h2>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              <Tip n={1} title="Use a Wayland session">
                GNOME 42+ and KDE Plasma 5.27+ route screen sharing through PipeWire. Only what you pick gets shared.
              </Tip>
              <Tip n={2} title="Share a window, not the screen">
                When Meet, Zoom or Teams asks what to share, choose the specific window or browser tab. The overlay stays out of the share.
              </Tip>
              <Tip n={3} title="Need full-screen share?">
                <span className="inline-flex items-center gap-1">
                  <Smartphone size={13} className="text-brand-600" /> Turn on phone companion mode
                </span>{" "}
                and keep answers off your monitor entirely.
              </Tip>
            </div>
            <p className="mt-6 text-xs text-slate-500">
              On X11, any app can capture the whole display, so we recommend phone companion mode there. Audio is always captured locally via PipeWire or PulseAudio.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

function Tip({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500/15 text-xs font-bold text-brand-700">{n}</span>
      <h3 className="mt-3 font-medium text-slate-900">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}
