"use client";

import { useFormStatus } from "react-dom";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

const inputCls =
  "w-full rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand-500/60 focus:bg-slate-900/[0.05] focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-50";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: ReactNode };

export function Field({ label, error, hint, id, name, ...rest }: FieldProps) {
  const fid = id ?? name;
  return (
    <div>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input id={fid} name={name} className={`${inputCls} ${error ? "border-accent-500/60" : ""}`} aria-invalid={!!error} {...rest} />
      {error ? <p className="mt-1.5 text-xs text-accent-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: ReactNode };

export function TextArea({ label, error, hint, id, name, ...rest }: TextAreaProps) {
  const fid = id ?? name;
  return (
    <div>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea id={fid} name={name} className={`${inputCls} min-h-[140px] resize-y ${error ? "border-accent-500/60" : ""}`} aria-invalid={!!error} {...rest} />
      {error ? <p className="mt-1.5 text-xs text-accent-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function SubmitButton({ children, variant = "fire", className = "" }: { children: ReactNode; variant?: "fire" | "ghost" | "danger"; className?: string }) {
  const { pending } = useFormStatus();
  const base =
    variant === "fire"
      ? "btn-primary"
      : variant === "danger"
        ? "inline-flex items-center justify-center gap-2 rounded-xl border border-accent-500/40 bg-accent-500/10 px-5 py-3 text-sm font-semibold text-accent-600 transition hover:bg-accent-500/20"
        : "btn-ghost";
  return (
    <button type="submit" disabled={pending} className={`${base} disabled:cursor-not-allowed disabled:opacity-60 ${className}`}>
      {pending && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function FormMessage({ state }: { state?: { error?: string; success?: string } }) {
  if (state?.error)
    return (
      <div role="alert" className="flex items-start gap-2 rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm text-accent-600">
        <AlertCircle size={16} className="mt-0.5 shrink-0" /> {state.error}
      </div>
    );
  if (state?.success)
    return (
      <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600">
        <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> {state.success}
      </div>
    );
  return null;
}
