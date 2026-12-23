import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-4">
          {title && <h2 className="font-display text-base font-semibold text-slate-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function scoreTone(score: number | null | undefined) {
  if (score == null) return { text: "text-slate-500", bg: "bg-slate-900/[0.04]", border: "border-slate-900/10", label: "Not scored" };
  if (score >= 80) return { text: "text-emerald-600", bg: "bg-emerald-500/10", border: "border-emerald-500/25", label: "Strong" };
  if (score >= 60) return { text: "text-volt-700", bg: "bg-volt-400/10", border: "border-volt-400/25", label: "Good" };
  return { text: "text-accent-600", bg: "bg-accent-500/10", border: "border-accent-500/25", label: "Needs work" };
}

export function ScoreBadge({ score, size = "sm" }: { score: number | null | undefined; size?: "sm" | "lg" }) {
  const t = scoreTone(score);
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border font-semibold ${t.bg} ${t.border} ${t.text} ${
        size === "lg" ? "px-4 py-1.5 text-base" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      {score == null ? "—" : score}
    </span>
  );
}

export function formatDuration(sec: number) {
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(d);
}
