import Link from "next/link";
import type { Metadata } from "next";
import { Clock, ListVideo, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader, ScoreBadge, formatDate, formatDuration } from "@/components/app/ui";

export const metadata: Metadata = { title: "Interviews · Dragon AI" };

export default async function InterviewsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const q = (await searchParams).q?.trim().slice(0, 100) ?? "";

  const interviews = await db.interview.findMany({
    where: {
      userId: user.id,
      ...(q ? { OR: [{ company: { contains: q } }, { role: { contains: q } }] } : {}),
    },
    orderBy: { startedAt: "desc" },
    include: { _count: { select: { questions: true } } },
  });

  return (
    <>
      <PageHeader title="Interview history" subtitle="Transcripts, answers and scorecards from every session." />

      <form className="relative mb-6 max-w-md">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by company or role"
          className="w-full rounded-xl border border-slate-900/10 bg-slate-900/[0.03] py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </form>

      {interviews.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-500/25 bg-brand-500/[0.08]">
            <ListVideo className="text-brand-600" />
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-slate-900">{q ? "No matches" : "No interviews yet"}</h2>
          <p className="mt-2 max-w-sm text-sm text-slate-600">
            {q ? `Nothing matches "${q}". Try another company or role.` : "Start a session from the desktop app and it will show up here with a full scorecard."}
          </p>
          {!q && (
            <Link href="/dashboard" className="btn-primary mt-6">
              Download the app
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {interviews.map((iv) => (
            <Link key={iv.id} href={`/interviews/${iv.id}`} className="card group p-5 transition hover:-translate-y-0.5 hover:border-brand-500/30">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-base font-semibold text-slate-900">{iv.company ?? "Untitled interview"}</h2>
                    {iv.isSample && <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600">Sample</span>}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-slate-600">{iv.role ?? "Role not set"}</p>
                </div>
                <ScoreBadge score={iv.score} size="lg" />
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{formatDate(iv.startedAt)}</span>
                <span className="flex items-center gap-1">
                  <Clock size={12} /> {formatDuration(iv.durationSec)}
                </span>
                <span>{iv._count.questions} questions</span>
                <span className="ml-auto text-brand-700 opacity-0 transition group-hover:opacity-100">Open scorecard →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
