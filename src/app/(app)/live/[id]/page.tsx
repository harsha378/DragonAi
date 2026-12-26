import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { Square } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { endLiveSession } from "@/app/actions/live";
import { SESSION_MAX_MS } from "@/lib/session";
import { PageHeader } from "@/components/app/ui";
import { LiveSession } from "@/components/app/LiveSession";

export const metadata: Metadata = { title: "Live session · Dragon AI" };

export default async function LiveSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const interview = await db.interview.findFirst({
    where: { id, userId: user.id },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!interview) notFound();
  if (interview.status !== "live") redirect(`/interviews/${interview.id}`);

  const title = [interview.company, interview.role].filter(Boolean).join(" · ") || "Live session";

  return (
    <>
      <PageHeader
        title={title}
        subtitle="Dragon is ready. Start listening, or type a question to try it."
        action={
          <form action={endLiveSession}>
            <input type="hidden" name="id" value={interview.id} />
            <button type="submit" className="btn-ghost !py-2.5 text-red-600">
              <Square size={15} /> End session
            </button>
          </form>
        }
      />
      <LiveSession
        interviewId={interview.id}
        endsAt={interview.startedAt.getTime() + SESSION_MAX_MS}
        initial={interview.questions.map((q) => ({ id: q.id, question: q.question, answer: q.answer }))}
        hasPdfResume={Boolean(user.resumeKey?.endsWith(".pdf"))}
        hasJobDescription={Boolean(user.jobDescription?.trim())}
      />
    </>
  );
}
