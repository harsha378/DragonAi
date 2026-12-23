import { Logo } from "./Logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "Pricing", href: "/#pricing" },
      { label: "Download", href: "/download" },
      { label: "Changelog", href: "#" },
    ],
  },
  {
    title: "Resources",
    links: ["Interview guides", "Blog", "Help center", "System status"].map((label) => ({ label, href: "#" })),
  },
  {
    title: "Company",
    links: ["About", "Contact", "Privacy policy", "Terms of service", "Refund policy"].map((label) => ({ label, href: "#" })),
  },
];

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-slate-900/[0.06] bg-white/85 backdrop-blur-md">
      <div className="container-x grid gap-12 py-16 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
            The real-time interview co-pilot that helps you walk in prepared and walk out with an offer.
          </p>
          <p className="mt-6 text-sm text-slate-500">
            <a href="mailto:hello@dragonai.app" className="hover:text-brand-700">
              hello@dragonai.app
            </a>
          </p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h4 className="text-sm font-semibold text-slate-900">{c.title}</h4>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.label}>
                  <a href={l.href} className="text-sm text-slate-500 transition hover:text-brand-700">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-900/[0.06]">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-xs text-slate-400 sm:flex-row">
          <span>© {new Date().getFullYear()} Dragon AI. All rights reserved.</span>
          <span>Made with 🔥 in India</span>
        </div>
      </div>
    </footer>
  );
}
