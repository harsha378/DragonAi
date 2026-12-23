import { z } from "zod";

export const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
export const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.");

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === "" || /^\+?[0-9 ()-]{10,20}$/.test(v), "Enter a valid phone number."),
  targetRole: z.string().trim().max(100),
  experience: z.string().trim().max(40),
  jobDescription: z.string().trim().max(10000, "Job description is too long (10,000 characters max)."),
});

export type FormState =
  | { error?: string; success?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | undefined;

export function firstError(err: z.ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: err.issues[0]?.message ?? "Please check your details.", fieldErrors };
}
