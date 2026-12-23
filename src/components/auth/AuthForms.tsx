"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, requestPasswordReset, resetPassword, signup } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/ui/form";

export function SignupForm() {
  const [state, action] = useActionState(signup, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Full name" name="name" autoComplete="name" required error={state?.fieldErrors?.name} defaultValue={state?.values?.name} key={`n${state?.values?.name}`} />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state?.fieldErrors?.email} defaultValue={state?.values?.email} key={`e${state?.values?.email}`} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        error={state?.fieldErrors?.password}
        hint="At least 8 characters."
      />
      <SubmitButton className="w-full">Create free account</SubmitButton>
      <p className="text-center text-xs text-slate-500">
        By signing up you agree to our{" "}
        <Link href="#" className="text-slate-600 underline-offset-2 hover:underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="#" className="text-slate-600 underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
}

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state ?? (notice ? { success: notice } : undefined)} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state?.fieldErrors?.email} defaultValue={state?.values?.email} key={`e${state?.values?.email}`} />
      <div>
        <Field label="Password" name="password" type="password" autoComplete="current-password" required error={state?.fieldErrors?.password} />
        <div className="mt-2 text-right">
          <Link href="/forgot-password" className="text-xs text-brand-700 hover:text-brand-700">
            Forgot password?
          </Link>
        </div>
      </div>
      <SubmitButton className="w-full">Sign in</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <SubmitButton className="w-full">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." />
      <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      <SubmitButton className="w-full">Set new password</SubmitButton>
    </form>
  );
}
