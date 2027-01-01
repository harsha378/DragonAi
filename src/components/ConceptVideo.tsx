import { Reveal } from "./Reveal";

/** A short concept film that explains the idea behind Dragon AI. The file is streamed from /api/media/concept. */
export function ConceptVideo() {
  return (
    <section id="concept" className="relative scroll-mt-20 py-24">
      <div className="container-x">
        <div className="mx-auto grid max-w-5xl items-center gap-12 md:grid-cols-2">
          <Reveal>
            <span className="eyebrow">See the idea</span>
            <h2 className="section-title mt-5">
              Walk in <span className="text-gradient">ready</span>, every time.
            </h2>
            <p className="section-sub !mx-0 !text-left">
              A 30-second look at why we built Dragon AI: one person, a room full of pressure, and a dragon that has your back.
            </p>
          </Reveal>

          <Reveal delay={0.1} className="mx-auto w-full max-w-[300px]">
            <div className="overflow-hidden rounded-[2rem] border border-slate-900/10 bg-slate-900 shadow-glow">
              <video
                className="aspect-[9/16] w-full bg-slate-900 object-cover"
                controls
                playsInline
                preload="none"
                poster="/concept-poster.jpg"
                aria-label="Dragon AI concept video"
              >
                <source src="/api/media/concept?v=2" type="video/mp4" />
              </video>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
