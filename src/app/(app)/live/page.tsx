import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2, Circle, Radio } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiConfigured } from "@/lib/ai";
import { SESSION_MAX_MS } from "@/lib/session";
import { PageHeader, Panel } from "@/components/app/ui";
import { StartLiveForm } from "@/components/app/StartLiveForm";

export const metadata: Metadata = { title: "Live session · Dragon AI" };

export default async function LivePage() {
  const user = await requireUser();
  const active = await db.interview.findFirst({ where: { userId: user.id, status: "live", startedAt: { gt: new Date(Date.now() - SESSION_MAX_MS) } }, orderBy: { startedAt: "desc" } });

  const checks = [
    { ok: aiConfigured(), label: "AI answers are switched on", hint: "Add ANTHROPIC_API_KEY to .env and restart the server." },
    { ok: Boolean(process.env.DEEPGRAM_API_KEY), label: "Fast transcription (Deepgram)", hint: "Optional. Without it, Chrome's built-in speech recognition is used (microphone only)." },
    { ok: Boolean(user.resumeKey?.endsWith(".pdf")), label: "Resume uploaded as PDF", hint: "Answers use your real projects and numbers.", href: "/profile" },
    { ok: Boolean(user.jobDescription?.trim()), label: "Job description added", hint: "Answers match what the team is hiring for.", href: "/profile" },
  ];

  return (
    <>
      <PageHeader title="Live session" subtitle="Dragon listens to the conversation and suggests what to say, based on your resume and the job." />

      {active && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-center gap-2 text-sm text-emerald-800">
            <Radio size={16} /> You have a session in progress{active.company ? ` for ${active.company}` : ""}.
          </p>
          <Link href={`/live/${active.id}`} className="btn-primary !py-2">
            Resume session
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Start a new session">
          <p className="mb-5 text-sm text-slate-600">
            You have <strong className="text-slate-900">{user.credits}</strong> credit{user.credits === 1 ? "" : "s"}. One credit covers a session of up to 3 hours.{" "}
            {user.credits === 0 && (
              <Link href="/buy" className="font-medium text-brand-700 underline-offset-2 hover:underline">
                Buy credits
              </Link>
            )}
          </p>
          <StartLiveForm defaultRole={user.targetRole} credits={user.credits} />
        </Panel>

        <Panel title="Setup checklist">
          <ul className="space-y-3">
            {checks.map((c) => (
              <li key={c.label} className="flex gap-3">
                {c.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" /> : <Circle size={18} className="mt-0.5 shrink-0 text-slate-300" />}
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {c.href && !c.ok ? (
                      <Link href={c.href} className="hover:text-brand-700">
                        {c.label}
                      </Link>
                    ) : (
                      c.label
                    )}
                  </p>
                  {!c.ok && <p className="text-xs text-slate-500">{c.hint}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
