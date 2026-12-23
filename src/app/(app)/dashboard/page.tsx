import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Check, Coins, FileText, Sparkles, Target, Trophy, Briefcase, ListVideo, Radio } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DownloadButtons } from "@/components/DownloadButtons";
import { Panel, PageHeader, ScoreBadge, formatDate, formatDuration } from "@/components/app/ui";

export const metadata: Metadata = { title: "Dashboard · Dragon AI" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser();
  const { welcome } = await searchParams;

  const [recent, stats] = await Promise.all([
    db.interview.findMany({ where: { userId: user.id }, orderBy: { startedAt: "desc" }, take: 5 }),
    db.interview.aggregate({ where: { userId: user.id, isSample: false }, _count: true, _avg: { score: true } }),
  ]);

  const checklist = [
    { done: true, label: "Create your account", href: "/profile", icon: Check },
    { done: !!user.resumeKey, label: "Upload your resume", href: "/profile#resume", icon: FileText },
    { done: !!user.targetRole, label: "Set your target role", href: "/profile", icon: Target },
    { done: !!user.jobDescription, label: "Paste the job description", href: "/profile#job", icon: Briefcase },
  ];
  const completed = checklist.filter((c) => c.done).length;
  const pct = Math.round((completed / checklist.length) * 100);
  const firstName = user.name.split(" ")[0];

  return (
    <>
      {welcome && (
        <div className="border-glow mb-6 flex items-start gap-3 rounded-2xl bg-brand-500/[0.08] p-5">
          <Sparkles className="mt-0.5 shrink-0 text-brand-600" size={20} />
          <div>
            <p className="font-medium text-slate-900">Welcome to Dragon AI, {firstName}! 🔥</p>
            <p className="mt-1 text-sm text-slate-600">
              Your free interview credit is ready. Finish your profile so Dragon can tailor every answer to you.
            </p>
          </div>
        </div>
      )}

      <PageHeader
        title={<>Hey {firstName}, ready to race ahead?</>}
        subtitle="Here's how your interview prep is going."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/buy" className="btn-ghost">
              <Coins size={16} /> Buy credits
            </Link>
            <Link href="/live" className="btn-primary">
              <Radio size={16} /> Start live session
            </Link>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={Coins} label="Credits available" value={user.credits} hint={user.credits === 0 ? "Top up to start your next interview" : "1 credit = 1 interview"} accent />
        <StatCard icon={ListVideo} label="Interviews completed" value={stats._count} hint="Excludes the sample session" />
        <StatCard
          icon={Trophy}
          label="Average score"
          value={stats._avg.score != null ? Math.round(stats._avg.score) : "—"}
          hint={stats._avg.score != null ? "Across all scored interviews" : "Complete an interview to get scored"}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Recent interviews */}
        <Panel
          title="Recent interviews"
          action={
            <Link href="/interviews" className="text-sm text-brand-700 hover:text-brand-700">
              View all →
            </Link>
          }
        >
          {recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No interviews yet. Download the desktop app to start your first session.</p>
          ) : (
            <ul className="-mx-2 divide-y divide-slate-900/[0.05]">
              {recent.map((iv) => (
                <li key={iv.id}>
                  <Link href={`/interviews/${iv.id}`} className="flex items-center gap-4 rounded-xl px-2 py-3.5 transition hover:bg-slate-900/[0.03]">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900/[0.04] font-display text-sm font-semibold text-slate-700">
                      {(iv.company ?? "?")[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-slate-900">{iv.company ?? "Untitled interview"}</span>
                        {iv.isSample && <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600">Sample</span>}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {iv.role ?? "Role not set"} · {formatDate(iv.startedAt)} · {formatDuration(iv.durationSec)}
                      </div>
                    </div>
                    <ScoreBadge score={iv.score} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {/* Setup checklist */}
          <Panel title="Get interview-ready" action={<span className="text-sm font-semibold text-brand-700">{pct}%</span>}>
            <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-slate-900/[0.06]">
              <div className="h-full rounded-full bg-brand-gradient transition-all" style={{ width: `${pct}%` }} />
            </div>
            <ul className="space-y-1">
              {checklist.map((c) => (
                <li key={c.label}>
                  <Link href={c.href} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-slate-900/[0.03]">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        c.done ? "bg-brand-500/20 text-brand-700" : "border border-slate-900/15 text-slate-400"
                      }`}
                    >
                      {c.done ? <Check size={13} /> : <c.icon size={12} />}
                    </span>
                    <span className={`flex-1 text-sm ${c.done ? "text-slate-500 line-through" : "text-slate-800"}`}>{c.label}</span>
                    {!c.done && <ArrowRight size={14} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" />}
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          {/* Download */}
          <Panel title="Get the desktop app">
            <p className="text-sm leading-relaxed text-slate-600">
              The app listens to your interview audio on-device and shows answers in a stealth overlay built to stay out of your screen share.
            </p>
            <DownloadButtons size="sm" className="mt-5" />
            <p className="mt-3 text-xs text-slate-500">
              Sign in to the app with the same email and password.{" "}
              <Link href="/download" className="text-brand-700 hover:text-brand-700">
                All downloads →
              </Link>
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: React.ReactNode;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className={`card p-5 ${accent ? "border-brand-500/25 bg-gradient-to-br from-brand-500/[0.10] to-transparent" : ""}`}>
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <Icon size={16} className={accent ? "text-volt-600" : "text-slate-500"} />
        {label}
      </div>
      <div className={`mt-3 font-display text-4xl font-bold ${accent ? "text-gradient" : "text-slate-900"}`}>{value}</div>
      <div className="mt-1.5 text-xs text-slate-500">{hint}</div>
    </div>
  );
}
