import { Reveal } from "./Reveal";

const STATS = [
  { value: "<1s", label: "to the first word of your answer" },
  { value: "0px", label: "of overlay visible in screen share" },
  { value: "40+", label: "languages and accents understood" },
  { value: "100%", label: "of audio processed on your device" },
];

export function StatsBar() {
  return (
    <section className="relative border-y border-slate-900/[0.06] bg-slate-50/40">
      <div className="container-x grid grid-cols-2 gap-y-10 py-12 md:grid-cols-4">
        {STATS.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08} className="px-4 text-center md:border-l md:border-slate-900/[0.06] md:first:border-l-0">
            <div className="font-display text-4xl font-bold text-gradient sm:text-5xl">{s.value}</div>
            <div className="mx-auto mt-2 max-w-[12rem] text-sm text-slate-600">{s.label}</div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
