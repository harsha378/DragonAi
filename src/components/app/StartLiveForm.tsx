"use client";

import { useActionState } from "react";
import { startLiveSession, type LiveFormState } from "@/app/actions/live";
import { Field, FormMessage, SubmitButton } from "@/components/ui/form";

export function StartLiveForm({ defaultRole, credits }: { defaultRole?: string | null; credits: number }) {
  const [state, action] = useActionState<LiveFormState, FormData>(startLiveSession, undefined);
  const v = state?.values;
  return (
    <form action={action} className="space-y-4" key={`${v?.company}|${v?.role}`}>
      <FormMessage state={state} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Company (optional)" name="company" placeholder="e.g. Acme Corp" defaultValue={v?.company ?? ""} maxLength={80} />
        <Field label="Role (optional)" name="role" placeholder="e.g. Backend Engineer" defaultValue={v?.role ?? defaultRole ?? ""} maxLength={80} />
      </div>
      <SubmitButton className="w-full sm:w-auto">{credits > 0 ? "Start live session · uses 1 credit" : "Start live session"}</SubmitButton>
    </form>
  );
}
