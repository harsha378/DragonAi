import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Sign in · Dragon AI" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to manage your interviews and credits."
      footer={
        <>
          New to Dragon AI?{" "}
          <Link href="/signup" className="font-medium text-brand-700 hover:text-brand-700">
            Create a free account
          </Link>
        </>
      }
    >
      <LoginForm next={next} notice={reset ? "Password updated. Sign in with your new password." : undefined} />
    </AuthCard>
  );
}
