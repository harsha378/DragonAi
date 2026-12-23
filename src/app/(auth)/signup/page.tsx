import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Gift } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { AuthCard } from "@/components/auth/AuthCard";
import { SignupForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create account · Dragon AI" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <AuthCard
      title="Create your account"
      subtitle={
        <span className="inline-flex items-center gap-1.5">
          <Gift size={14} className="text-brand-600" /> Your first interview is on us. No credit card needed.
        </span>
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:text-brand-700">
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthCard>
  );
}
