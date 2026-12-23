"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { deleteUpload, deleteUserUploads, RESUME_MAX_BYTES, RESUME_TYPES, saveUpload, sniffResume } from "@/lib/uploads";
import { firstError, password as passwordSchema, profileSchema, type FormState } from "@/lib/validation";

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = Object.fromEntries(
    ["name", "phone", "targetRole", "experience", "jobDescription"].map((k) => [k, String(formData.get(k) ?? "")]),
  );
  const parsed = profileSchema.safeParse(values);
  // Echo values back so React's post-action form reset doesn't discard the user's edits.
  if (!parsed.success) return { ...firstError(parsed.error), values };

  const d = parsed.data;
  await db.user.update({
    where: { id: user.id },
    data: {
      name: d.name,
      phone: d.phone || null,
      targetRole: d.targetRole || null,
      experience: d.experience || null,
      jobDescription: d.jobDescription || null,
    },
  });
  revalidatePath("/", "layout");
  return { success: "Profile saved." };
}

export async function uploadResume(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const file = formData.get("resume");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a PDF or DOCX file to upload." };
  if (file.size > RESUME_MAX_BYTES) return { error: "File is too large. The limit is 5 MB." };

  const declared = RESUME_TYPES[file.type];
  const buf = Buffer.from(await file.arrayBuffer());
  const actual = sniffResume(buf);
  if (!declared || actual !== declared) return { error: "Only PDF or DOCX files are supported." };

  const key = await saveUpload(user.id, actual, buf);
  await db.user.update({
    where: { id: user.id },
    data: { resumeKey: key, resumeName: file.name.slice(0, 200), resumeUploadedAt: new Date() },
  });
  await deleteUpload(user.resumeKey);
  revalidatePath("/", "layout");
  return { success: "Resume uploaded. Dragon will use it to tailor your answers." };
}

export async function removeResume() {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { resumeKey: null, resumeName: null, resumeUploadedAt: null } });
  await deleteUpload(user.resumeKey);
  revalidatePath("/", "layout");
}

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const parsed = passwordSchema.safeParse(formData.get("password"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data !== formData.get("confirm")) return { error: "New passwords do not match." };
  if (!(await verifyPassword(current, user.passwordHash))) return { error: "Your current password is incorrect." };

  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data) } });
  return { success: "Password updated." };
}

export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (formData.get("confirmDelete") !== "DELETE") return { error: 'Type DELETE to confirm.' };

  await deleteUserUploads(user.id);
  await destroySession();
  await db.user.delete({ where: { id: user.id } });
  redirect("/?deleted=1");
}
