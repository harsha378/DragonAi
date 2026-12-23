"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export async function deleteInterview(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  await db.interview.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/interviews");
  redirect("/interviews");
}
