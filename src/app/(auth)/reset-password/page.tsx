import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { ResetPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Set new password · Dragon AI" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  if (!token)
    return (
      <AuthCard title="Link missing" subtitle="This page needs a reset link from your email.">
        <Link href="/forgot-password" className="btn-primary w-full">
          Request a new link
        </Link>
      </AuthCard>
    );

  return (
    <AuthCard title="Set a new password" subtitle="Choose a strong password you don't use anywhere else.">
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
