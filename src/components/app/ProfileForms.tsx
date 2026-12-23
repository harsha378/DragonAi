"use client";

import { useActionState, useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { changePassword, deleteAccount, removeResume, updateProfile, uploadResume } from "@/app/actions/profile";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/ui/form";

type ProfileUser = {
  name: string;
  email: string;
  phone: string | null;
  targetRole: string | null;
  experience: string | null;
  jobDescription: string | null;
};

const EXPERIENCE = ["", "Student / Intern", "0–2 years", "2–5 years", "5–10 years", "10+ years"];

export function ProfileForm({ user }: { user: ProfileUser }) {
  const [state, action] = useActionState(updateProfile, undefined);
  const v = { ...user, ...state?.values };
  const [jdLength, setJdLength] = useState(user.jobDescription?.length ?? 0);

  // Remount with the submitted values after a failed save so nothing typed is lost.
  return (
    <form action={action} className="space-y-5" key={state?.values ? JSON.stringify(state.values) : "saved"}>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="name" defaultValue={v.name} required error={state?.fieldErrors?.name} />
        <Field label="Email" name="email" defaultValue={user.email} disabled hint="Contact support to change your email." />
        <Field label="Phone" name="phone" type="tel" defaultValue={v.phone ?? ""} placeholder="+91 98765 43210" error={state?.fieldErrors?.phone} />
        <div>
          <label htmlFor="experience" className="mb-1.5 block text-sm font-medium text-slate-700">
            Experience
          </label>
          <select
            id="experience"
            name="experience"
            defaultValue={v.experience ?? ""}
            className="w-full rounded-xl border border-slate-900/10 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            {EXPERIENCE.map((e) => (
              <option key={e} value={e}>
                {e || "Select…"}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <Field label="Target role" name="targetRole" defaultValue={v.targetRole ?? ""} placeholder="e.g. Senior Backend Engineer" error={state?.fieldErrors?.targetRole} />
        </div>
      </div>
      <div id="job" className="scroll-mt-24">
        <TextArea
          label="Job description"
          name="jobDescription"
          defaultValue={v.jobDescription ?? ""}
          placeholder="Paste the job description for your upcoming interview. Dragon uses it to match your answers to what the team is looking for."
          maxLength={10000}
          rows={8}
          onChange={(e) => setJdLength(e.target.value.length)}
          error={state?.fieldErrors?.jobDescription}
          hint={`${jdLength.toLocaleString()} / 10,000 characters`}
        />
      </div>
      <SubmitButton>Save profile</SubmitButton>
    </form>
  );
}

export function ResumeForm({ resumeName, uploadedAt }: { resumeName: string | null; uploadedAt: string | null }) {
  const [state, action] = useActionState(uploadResume, undefined);
  const [picked, setPicked] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4">
      <FormMessage state={state} />

      {resumeName && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-900/10 bg-slate-900/[0.03] p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500/15">
            <FileText size={18} className="text-brand-600" />
          </div>
          <div className="min-w-0 flex-1">
            <a href="/api/resume" target="_blank" rel="noopener" className="block truncate text-sm font-medium text-slate-900 hover:text-brand-700">
              {resumeName}
            </a>
            {uploadedAt && <div className="text-xs text-slate-500">Uploaded {uploadedAt}</div>}
          </div>
          <form action={removeResume}>
            <button type="submit" className="rounded-lg p-2 text-slate-500 transition hover:bg-accent-500/10 hover:text-accent-600" aria-label="Remove resume" title="Remove resume">
              <X size={16} />
            </button>
          </form>
        </div>
      )}

      <form action={action} className="space-y-4" onSubmit={() => setPicked(null)}>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f && inputRef.current) {
              const dt = new DataTransfer();
              dt.items.add(f);
              inputRef.current.files = dt.files;
              setPicked(f.name);
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
            dragging ? "border-brand-500/60 bg-brand-500/[0.06]" : "border-slate-900/10 hover:border-brand-500/40 hover:bg-slate-900/[0.02]"
          }`}
        >
          <Upload size={22} className="text-brand-600" />
          <span className="mt-3 text-sm font-medium text-slate-900">{picked ?? (resumeName ? "Replace your resume" : "Drop your resume here or click to browse")}</span>
          <span className="mt-1 text-xs text-slate-500">PDF or DOCX · up to 5 MB</span>
          <input
            ref={inputRef}
            type="file"
            name="resume"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(e) => setPicked(e.target.files?.[0]?.name ?? null)}
          />
        </label>
        {picked && <SubmitButton>Upload resume</SubmitButton>}
      </form>
    </div>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <SubmitButton variant="ghost">Update password</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, undefined);
  const [typed, setTyped] = useState("");
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <p className="text-sm text-slate-600">
        This permanently deletes your account, resume, interview history and any unused credits. It can&apos;t be undone.
      </p>
      <Field label='Type "DELETE" to confirm' name="confirmDelete" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      {typed === "DELETE" && <SubmitButton variant="danger">Permanently delete my account</SubmitButton>}
    </form>
  );
}
