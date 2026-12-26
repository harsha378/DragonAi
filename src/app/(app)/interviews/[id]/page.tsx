import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Clock, Lightbulb, MessageSquareQuote, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteInterview } from "@/app/actions/interviews";
import { Panel, ScoreBadge, formatDate, formatDuration, scoreTone } from "@/components/app/ui";
import { DragonMark } from "@/components/Logo";

export const metadata: Metadata = { title: "Scorecard · Dragon AI" };

export default async function InterviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const iv = await db.interview.findFirst({
    where: { id, userId: user.id },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!iv) notFound();
  if (iv.status === "mock") redirect(`/mock/${iv.id}`);
  // Only mock interviews are scored, so scores mean these are the student's own answers.
  const isMock = !iv.isSample && iv.questions.some((q) => q.score != null);

  const tone = scoreTone(iv.score);
  const scored = iv.questions.filter((q) => q.score != null);
  const best = scored.reduce<(typeof scored)[number] | null>((a, q) => (!a || q.score! > a.score! ? q : a), null);
  const weakest = scored.reduce<(typeof scored)[number] | null>((a, q) => (!a || q.score! < a.score! ? q : a), null);

  return (
    <>
      <Link href="/interviews" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft size={16} /> All interviews
      </Link>

      {iv.isSample && (
        <div className="mb-6 rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-4 py-3 text-sm text-slate-600">
          This is a <span className="font-medium text-slate-800">sample scorecard</span> showing what you&apos;ll get after each real interview.
        </div>
      )}

      {/* Header */}
      <div className="card mb-6 flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
        <div className={`relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-4 ${tone.border} ${tone.bg}`}>
          <div className="text-center">
            <div className={`font-display text-4xl font-bold ${tone.text}`}>{iv.score ?? "—"}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500">{tone.label}</div>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">{iv.company ?? "Untitled interview"}</h1>
          <p className="mt-1 text-slate-600">{iv.role ?? "Role not set"}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500">
            <span>{formatDate(iv.startedAt)}</span>
            <span className="flex items-center gap-1">
              <Clock size={14} /> {formatDuration(iv.durationSec)}
            </span>
            <span>{iv.questions.length} questions</span>
          </div>
        </div>
        <form action={deleteInterview}>
          <input type="hidden" name="id" value={iv.id} />
          <button type="submit" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-slate-500 transition hover:bg-accent-500/10 hover:text-accent-600">
            <Trash2 size={15} /> Delete
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        {/* Q&A transcript */}
        <div className="space-y-4">
          {iv.questions.map((q) => (
            <article key={q.id} className="card p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-900/[0.06] text-xs font-semibold text-slate-600">
                    {q.position}
                  </span>
                  <h2 className="font-medium leading-relaxed text-slate-900">{q.question}</h2>
                </div>
                <ScoreBadge score={q.score} />
              </div>

              {q.spokenAnswer && (
                <div className="mt-4 rounded-xl border border-slate-900/10 bg-slate-900/[0.02] p-4">
                  <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-600">What you said</div>
                  <p className="text-sm leading-relaxed text-slate-700">{q.spokenAnswer}</p>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-brand-500/15 bg-brand-500/[0.04] p-4">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-brand-600/80">
                  {isMock ? (
                    "Your answer"
                  ) : (
                    <>
                      <DragonMark className="h-3.5 w-3.5" /> Dragon&apos;s answer
                    </>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-slate-700">{q.answer || "No suggestion was saved for this question."}</p>
              </div>

              {q.feedback && (
                <div className="mt-3 flex items-start gap-2 text-sm text-slate-600">
                  <Lightbulb size={15} className="mt-0.5 shrink-0 text-volt-600" />
                  <span className="whitespace-pre-wrap">{q.feedback}</span>
                </div>
              )}
            </article>
          ))}
          {iv.questions.length === 0 && <div className="card p-10 text-center text-sm text-slate-500">No questions were recorded in this session.</div>}
        </div>

        {/* Insights */}
        <div className="space-y-6">
          {iv.summary && (
            <Panel title="AI summary">
              <p className="text-sm leading-relaxed text-slate-700">{iv.summary}</p>
            </Panel>
          )}
          {best && weakest && best.id !== weakest.id && (
            <Panel title="Highlights">
              <div className="space-y-4 text-sm">
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-emerald-600">
                    <MessageSquareQuote size={13} /> Strongest answer
                  </div>
                  <p className="text-slate-700">{best.question}</p>
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-volt-700">
                    <MessageSquareQuote size={13} /> Prep before next round
                  </div>
                  <p className="text-slate-700">{weakest.question}</p>
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
