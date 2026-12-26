import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DeleteAccountForm, PasswordForm, ProfileForm, ResumeForm } from "@/components/app/ProfileForms";
import { PageHeader, Panel, ScoreBadge, formatDate } from "@/components/app/ui";

export const metadata: Metadata = { title: "Profile · Dragon AI" };

export default async function ProfilePage() {
  const user = await requireUser();
  const interviews = await db.interview.findMany({
    where: { userId: user.id, isSample: false, status: "completed" },
    orderBy: { startedAt: "desc" },
    take: 5,
    include: { questions: { orderBy: { position: "asc" } } },
  });

  return (
    <>
      <PageHeader title="Profile" subtitle="The more Dragon knows about you, the more your answers sound like you." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Your details">
          <ProfileForm
            user={{
              name: user.name,
              email: user.email,
              phone: user.phone,
              targetRole: user.targetRole,
              experience: user.experience,
              jobDescription: user.jobDescription,
            }}
          />
        </Panel>

        <div className="space-y-6">
          <div id="resume" className="scroll-mt-24">
            <Panel title="Resume">
              <ResumeForm resumeName={user.resumeName} uploadedAt={user.resumeUploadedAt ? formatDate(user.resumeUploadedAt) : null} />
            </Panel>
          </div>
          <Panel title="Change password">
            <PasswordForm />
          </Panel>
          <Panel title={<span className="text-accent-600">Delete account</span>} className="border-accent-500/20">
            <DeleteAccountForm />
          </Panel>
        </div>
      </div>

      <div id="history" className="mt-6 scroll-mt-24">
        <Panel title="My interview history">
          {interviews.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">After each interview, the questions and your answers are saved here.</p>
          ) : (
            <div className="divide-y divide-slate-900/[0.06]">
              {interviews.map((iv) => {
                // Only mock interviews are scored; there, "answer" is the student's own answer.
                const isMock = iv.questions.some((q) => q.score != null);
                return (
                  <details key={iv.id} className="py-4">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className="font-medium text-slate-900">{[iv.company, iv.role].filter(Boolean).join(" · ") || "Untitled interview"}</span>
                      <span className="text-slate-500">
                        {isMock ? "Mock" : "Live"} · {formatDate(iv.startedAt)} · {iv.questions.length} questions
                      </span>
                      {iv.score != null && <ScoreBadge score={iv.score} />}
                    </summary>
                    <ol className="mt-4 space-y-4">
                      {iv.questions.map((q) => (
                        <li key={q.id} className="text-sm leading-relaxed">
                          <p className="font-medium text-slate-900">
                            {q.position}. {q.question}
                          </p>
                          <p className="mt-1 text-slate-600">{(isMock ? q.answer : q.spokenAnswer) || "Your spoken answer was not recorded."}</p>
                        </li>
                      ))}
                    </ol>
                    <Link href={`/interviews/${iv.id}`} className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">
                      Open full details
                    </Link>
                  </details>
                );
              })}
            </div>
          )}
          <Link href="/interviews" className="mt-4 inline-block text-sm text-brand-700 hover:underline">
            See all interviews
          </Link>
        </Panel>
      </div>
    </>
  );
}
