"use client";

import { useActionState } from "react";
import { startMockInterview, type LiveFormState } from "@/app/actions/live";
import { Field, FormMessage, SubmitButton } from "@/components/ui/form";

export function StartMockForm({ defaultRole }: { defaultRole?: string | null }) {
  const [state, action] = useActionState<LiveFormState, FormData>(startMockInterview, undefined);
  const v = state?.values;
  return (
    <form action={action} className="space-y-4" key={`${v?.company}|${v?.role}`}>
      <FormMessage state={state} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Role" name="role" placeholder="e.g. Java Developer" defaultValue={v?.role ?? defaultRole ?? ""} maxLength={60} required />
        <Field label="Company (optional)" name="company" placeholder="e.g. Acme Corp" defaultValue={v?.company ?? ""} maxLength={80} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">Level</legend>
        <div className="flex gap-5 text-sm text-slate-700">
          {["Fresher", "Experienced"].map((level, i) => (
            <label key={level} className="inline-flex cursor-pointer items-center gap-2">
              <input type="radio" name="level" value={level} defaultChecked={i === 0} className="accent-brand-600" /> {level}
            </label>
          ))}
        </div>
      </fieldset>
      <SubmitButton className="w-full sm:w-auto">Start mock interview · uses 1 credit</SubmitButton>
    </form>
  );
}
