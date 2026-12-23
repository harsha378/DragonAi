import "server-only";
import path from "node:path";
import { mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

// Private storage outside /public so files are only served through an authenticated route.
// Swap for S3/R2 in production; keys stay the same shape.
const ROOT = path.join(process.cwd(), "uploads");

export const RESUME_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;

function resolveKey(key: string) {
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid storage key");
  return full;
}

/** Check file signatures so a renamed file can't pass as a PDF/DOCX. */
export function sniffResume(buf: Buffer): "pdf" | "docx" | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return "docx";
  return null;
}

export async function saveUpload(userId: string, ext: string, data: Buffer) {
  const key = `${userId}/${randomBytes(12).toString("hex")}.${ext}`;
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
  return key;
}

export const readUpload = (key: string) => readFile(resolveKey(key));

export async function deleteUpload(key: string | null | undefined) {
  if (!key) return;
  await rm(resolveKey(key), { force: true });
}

export async function deleteUserUploads(userId: string) {
  await rm(resolveKey(`${userId}/`), { recursive: true, force: true });
}
