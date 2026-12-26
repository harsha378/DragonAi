import Link from "next/link";
import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MOCK_QUESTIONS } from "@/lib/mock";
import { PageHeader, Panel } from "@/components/app/ui";
import { StartMockForm } from "@/components/app/StartMockForm";

export const metadata: Metadata = { title: "Mock interview · Dragon AI" };

export default async function MockPage() {
  const user = await requireUser();
  const active = await db.interview.findFirst({ where: { userId: user.id, status: "mock" }, orderBy: { startedAt: "desc" } });

  return (
    <>
      <PageHeader title="Mock interview" subtitle="Dragon asks the questions, you answer, and you get feedback after each one." />
      {active && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-center gap-2 text-sm text-emerald-800">
            <GraduationCap size={16} /> You have a mock interview in progress{active.role ? ` for ${active.role}` : ""}.
          </p>
          <Link href={`/mock/${active.id}`} className="btn-primary !py-2">
            Continue
          </Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Start a mock interview">
          <p className="mb-5 text-sm text-slate-600">
            You have <strong className="text-slate-900">{user.credits}</strong> credit{user.credits === 1 ? "" : "s"}. Each mock interview has {MOCK_QUESTIONS} questions.
          </p>
          <StartMockForm defaultRole={user.targetRole} />
        </Panel>
        <Panel title="Practise with less help each time">
          <ol className="space-y-3 text-sm text-slate-600">
            <li><strong className="text-slate-800">1. Full answer:</strong> read a suggested answer and say it your way.</li>
            <li><strong className="text-slate-800">2. Hints:</strong> see a few short reminders and build the answer yourself.</li>
            <li><strong className="text-slate-800">3. No help:</strong> just you and the question, like the real interview.</li>
          </ol>
        </Panel>
      </div>
    </>
  );
}
