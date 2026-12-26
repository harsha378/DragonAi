import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MOCK_QUESTIONS } from "@/lib/mock";
import { PageHeader } from "@/components/app/ui";
import { MockInterview } from "@/components/app/MockInterview";

export const metadata: Metadata = { title: "Mock interview · Dragon AI" };

export default async function MockInterviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const interview = await db.interview.findFirst({ where: { id, userId: user.id } });
  if (!interview) notFound();
  if (interview.status !== "mock") redirect(`/interviews/${interview.id}`);
  return (
    <>
      <PageHeader title={[interview.company, interview.role].filter(Boolean).join(" · ") || "Mock interview"} subtitle="Practice interview. Answer aloud or type, then submit for feedback." />
      <MockInterview interviewId={interview.id} total={MOCK_QUESTIONS} />
    </>
  );
}
